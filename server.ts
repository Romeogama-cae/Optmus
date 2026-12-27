import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  buildBootstrap,
  buildTeamDashboard,
  computeProductStock,
  dateOnlyDaysOffset,
  deriveDebtView,
  hashPassword,
  loadDb,
  makeId,
  nextProductCode,
  nextSaleNumber,
  recordAudit,
  resetDb,
  saveDb,
  todayDateOnly,
  verifyPassword,
} from './server/store.ts';
import type {
  LicenceEtat,
  PaymentMode,
  TeamSessionUser,
  UserRole,
  UserSessionInfo,
} from './src/types/optimus.ts';

interface TeamSessionRecord {
  user: TeamSessionUser;
  expiresAt: number;
}

interface UserSessionRecord {
  userId: string;
  orgId: string;
  role: UserRole;
  expiresAt: number;
}

const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const SESSIONS_FILE = path.resolve(process.cwd(), 'data', 'optimus-sessions.json');
const teamSessions = new Map<string, TeamSessionRecord>();

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function loadUserSessions(): Map<string, UserSessionRecord> {
  const map = new Map<string, UserSessionRecord>();
  try {
    if (!fs.existsSync(SESSIONS_FILE)) return map;
    const raw = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8')) as Record<
      string,
      UserSessionRecord
    >;
    const now = Date.now();
    for (const [hash, rec] of Object.entries(raw)) {
      if (rec && rec.userId && rec.orgId && rec.expiresAt > now) {
        map.set(hash, rec);
      }
    }
  } catch {
    // Start with empty sessions map if file is corrupted or unreadable
  }
  return map;
}

function saveUserSessions(map: Map<string, UserSessionRecord>): void {
  try {
    const dir = path.dirname(SESSIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const now = Date.now();
    const obj: Record<string, UserSessionRecord> = {};
    for (const [hash, rec] of map.entries()) {
      if (rec.expiresAt > now) {
        obj[hash] = rec;
      }
    }
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj), 'utf-8');
  } catch {
    // Non-fatal persistence error; in-memory map remains valid
  }
}

const userSessions = loadUserSessions();

function createUserSession(userId: string, orgId: string, role: UserRole): string {
  const token = crypto.randomBytes(32).toString('hex');
  userSessions.set(hashSessionToken(token), {
    userId,
    orgId,
    role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  saveUserSessions(userSessions);
  return token;
}

function createTeamSession(user: TeamSessionUser): string {
  const token = crypto.randomBytes(32).toString('hex');
  teamSessions.set(token, { user, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getEnvAdminPasscode(): string {
  return String(process.env.OPTIMUS_ADMIN_PASSCODE ?? '').trim();
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractBearerToken(req: express.Request): string {
  const auth = String(req.headers.authorization ?? '');
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

function requireTeamAuth(
  req: express.Request,
  res: express.Response
): TeamSessionUser | null {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Connexion Équipe Optimus requise.' });
    return null;
  }
  const session = teamSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    teamSessions.delete(token);
    res.status(401).json({ error: 'Session expirée. Veuillez vous reconnecter.' });
    return null;
  }
  return session.user;
}

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildUserSessionInfo(
  db: ReturnType<typeof loadDb>,
  userId: string
): UserSessionInfo | null {
  const u = db.utilisateurs.find((usr) => usr.idUser === userId);
  if (!u || !u.actif) return null;
  const org = db.organisations.find((o) => o.idOrg === u.idOrg);
  if (!org) return null;
  return {
    idUser: u.idUser,
    idOrg: org.idOrg,
    orgNom: org.nom,
    nom: u.nom,
    email: u.email,
    telephone: u.telephone,
    role: u.role,
  };
}

function requireUserAuth(
  req: express.Request,
  res: express.Response
): { orgId: string; role: UserRole; user: UserSessionInfo } | null {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentification requise pour accéder à Optimus.' });
    return null;
  }
  const tokenHash = hashSessionToken(token);
  const session = userSessions.get(tokenHash);
  if (!session || session.expiresAt < Date.now()) {
    userSessions.delete(tokenHash);
    saveUserSessions(userSessions);
    res.status(401).json({ error: 'Session expirée. Veuillez vous reconnecter.' });
    return null;
  }
  const db = loadDb();
  const userInfo = buildUserSessionInfo(db, session.userId);
  if (!userInfo) {
    userSessions.delete(tokenHash);
    saveUserSessions(userSessions);
    res.status(401).json({ error: 'Ce compte utilisateur est désactivé ou introuvable.' });
    return null;
  }
  // Sliding expiration: keep session valid as long as user stays logged in
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  saveUserSessions(userSessions);
  return { orgId: userInfo.idOrg, role: userInfo.role, user: userInfo };
}

function ensureWritableLicence(orgId: string, res: express.Response): boolean {
  const db = loadDb();
  const lic = db.licences.find((l) => l.idOrg === orgId);
  if (!lic) {
    res.status(403).json({ error: 'Aucune licence trouvée pour cette organisation.' });
    return false;
  }
  if (lic.etat === 'expiree' || lic.etat === 'annulee') {
    const label = lic.etat === 'expiree' ? 'expirée' : 'annulée';
    res.status(403).json({
      error: `Licence ${label} : l’application est en mode lecture seule avec export.`,
    });
    return false;
  }
  return true;
}

const TRIAL_DAYS = 14;
const TRIAL_MAX_QUOTA = 15; // Quota limité de questions Optimus pendant l'essai gratuit (configurable)
const PROMAX_MONTHLY_QUOTA = 150;

function resolvePlanDurationDays(periode: string): number | null {
  if (/mise à niveau|prorata/i.test(periode)) return null; // Conserve l'échéance annuelle en cours
  if (/12 mois|annuel/i.test(periode)) return 365;
  if (/6 mois/i.test(periode)) return 180;
  if (/3 mois/i.test(periode)) return 90;
  if (/1 mois|mensuel/i.test(periode)) return 30;
  return 30;
}

function ensurePatron(role: UserRole, res: express.Response): boolean {
  if (role !== 'patron') {
    res.status(403).json({
      error: 'Action réservée au Patron. Votre profil Employé ne dispose pas de ce droit.',
    });
    return false;
  }
  return true;
}

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Health check for connection requirement
app.get('/api/ping', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// --- Merchant User Auth (strict server-side scrypt + opaque Bearer session) ---
app.post('/api/auth/register', (req, res) => {
  const { orgNom, orgType, nom, email, telephone, password } = req.body as {
    orgNom?: string;
    orgType?: string;
    nom?: string;
    email?: string;
    telephone?: string;
    password?: string;
  };

  const cleanOrgNom = String(orgNom ?? '').trim();
  const cleanNom = String(nom ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanTel = String(telephone ?? '').trim();
  const rawPassword = String(password ?? '');

  if (!cleanOrgNom || !cleanNom) {
    return res.status(400).json({
      error: 'Le nom du commerce et votre nom complet sont obligatoires.',
    });
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Veuillez saisir une adresse e-mail valide.' });
  }
  if (rawPassword.length < 8) {
    return res.status(400).json({
      error: 'Le mot de passe doit contenir au moins 8 caractères.',
    });
  }

  const db = loadDb();
  const existingEmail = db.utilisateurs.find(
    (u) => u.email && u.email.toLowerCase() === cleanEmail
  );
  if (existingEmail) {
    return res.status(409).json({
      error: 'Un compte utilisateur existe déjà avec cette adresse e-mail.',
    });
  }
  if (cleanTel) {
    const normalizedTel = cleanTel.replace(/\s+/g, '').toLowerCase();
    const existingPhone = db.utilisateurs.find(
      (u) => u.telephone && u.telephone.replace(/\s+/g, '').toLowerCase() === normalizedTel
    );
    if (existingPhone) {
      return res.status(409).json({
        error: 'Un compte utilisateur existe déjà avec ce numéro de téléphone.',
      });
    }
  }

  const idOrg = makeId('org');
  const idUser = makeId('usr');
  const { salt, hash } = hashPassword(rawPassword);

  db.organisations.push({
    idOrg,
    nom: cleanOrgNom,
    type: String(orgType ?? 'Commerce général').trim() || 'Commerce général',
    devise: 'CDF',
  });
  db.licences.push({
    idLicence: makeId('lic'),
    idOrg,
    formule: 'pro',
    optionMax: true,
    etat: 'essai',
    echeance: dateOnlyDaysOffset(TRIAL_DAYS),
    quotaMaxUtilise: 0,
    quotaMaxLimite: TRIAL_MAX_QUOTA,
    paiements: [],
  });
  db.utilisateurs.push({
    idUser,
    idOrg,
    nom: cleanNom,
    telephone: cleanTel,
    email: cleanEmail,
    role: 'patron',
    actif: true,
    passwordSalt: salt,
    passwordHash: hash,
  });
  db.categories.push(
    { idCat: makeId('cat'), idOrg, nom: 'Général' },
    { idCat: makeId('cat'), idOrg, nom: 'Boissons' },
    { idCat: makeId('cat'), idOrg, nom: 'Alimentation' }
  );
  db.productSeqByOrg[idOrg] = 0;
  db.saleSeqByOrg[idOrg] = 0;
  db.conversations[idOrg] = [];

  recordAudit(
    db,
    idOrg,
    idUser,
    'Inscription commerce',
    '—',
    `${cleanOrgNom} · Patron : ${cleanNom} (Essai 14 j)`
  );
  saveDb(db);

  const token = createUserSession(idUser, idOrg, 'patron');
  const userInfo = buildUserSessionInfo(db, idUser)!;
  res.status(201).json({
    token,
    user: userInfo,
    workspace: buildBootstrap(db, idOrg, 'patron', idUser),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body as {
    identifier?: string;
    password?: string;
  };
  const cleanId = String(identifier ?? '').trim().toLowerCase();
  const normalizedPhone = cleanId.replace(/\s+/g, '');
  const rawPassword = String(password ?? '');

  if (!cleanId || !rawPassword) {
    return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
  }

  const db = loadDb();
  const found = db.utilisateurs.find((u) => {
    const emailMatch = u.email && u.email.toLowerCase() === cleanId;
    const phoneMatch = u.telephone && u.telephone.replace(/\s+/g, '').toLowerCase() === normalizedPhone;
    return Boolean(emailMatch || phoneMatch);
  });

  if (!found || !found.passwordHash || !found.passwordSalt) {
    return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
  }
  if (!found.actif) {
    return res.status(403).json({
      error: 'Ce compte employé a été désactivé par le patron.',
    });
  }
  if (!verifyPassword(rawPassword, found.passwordSalt, found.passwordHash)) {
    return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
  }

  const token = createUserSession(found.idUser, found.idOrg, found.role);
  const userInfo = buildUserSessionInfo(db, found.idUser)!;
  res.json({
    token,
    user: userInfo,
    workspace: buildBootstrap(db, found.idOrg, found.role, found.idUser),
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    userSessions.delete(hashSessionToken(token));
    saveUserSessions(userSessions);
  }
  res.json({ ok: true });
});

// Direct session strictly limited to the public seeded demo Patron account (never real user orgs)
app.post('/api/auth/demo-patron', (_req, res) => {
  const db = loadDb();
  const demoPatron = db.utilisateurs.find(
    (u) => u.idUser === 'usr-patron-1' && u.idOrg === 'org-marche' && u.role === 'patron' && u.actif
  );
  if (!demoPatron) {
    res.status(404).json({ error: 'Espace Patron de démonstration indisponible.' });
    return;
  }
  const token = createUserSession(demoPatron.idUser, demoPatron.idOrg, demoPatron.role);
  const userInfo = buildUserSessionInfo(db, demoPatron.idUser)!;
  res.json({
    token,
    user: userInfo,
    workspace: buildBootstrap(db, demoPatron.idOrg, demoPatron.role, demoPatron.idUser),
  });
});

app.get('/api/auth/me', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  res.json({ user: auth.user });
});

// Bootstrap entire org-isolated workspace — AUTHENTICATED USERS ONLY
app.get('/api/workspace', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const db = loadDb();
  res.json(buildBootstrap(db, auth.orgId, auth.role, auth.user.idUser));
});

// --- Optimus / CAEX Team Auth & Dedicated Admin Endpoints ---
app.get('/api/team/status', (_req, res) => {
  const envPasscode = getEnvAdminPasscode();
  const db = loadDb();
  if (envPasscode) {
    return res.json({
      configured: true,
      envManaged: true,
      adminName: db.adminAccount?.nom ?? 'Équipe Optimus',
    });
  }
  if (db.adminAccount) {
    return res.json({
      configured: true,
      envManaged: false,
      adminName: db.adminAccount.nom,
      adminEmail: db.adminAccount.email,
    });
  }
  return res.json({ configured: false, envManaged: false });
});

app.post('/api/team/setup', (req, res) => {
  if (getEnvAdminPasscode()) {
    return res.status(409).json({
      error: 'L’accès équipe est déjà configuré par la variable serveur OPTIMUS_ADMIN_PASSCODE.',
    });
  }
  const db = loadDb();
  if (db.adminAccount) {
    return res.status(409).json({
      error: 'Le compte administrateur Équipe Optimus est déjà initialisé.',
    });
  }

  const { nom, email, password } = req.body as {
    nom?: string;
    email?: string;
    password?: string;
  };
  const cleanNom = String(nom ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = String(password ?? '');

  if (!cleanNom) {
    return res.status(400).json({ error: 'Indiquez le nom du responsable Optimus.' });
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Indiquez une adresse e-mail valide.' });
  }
  if (rawPassword.length < 8) {
    return res.status(400).json({
      error: 'Le mot de passe doit contenir au moins 8 caractères.',
    });
  }

  const { salt, hash } = hashPassword(rawPassword);
  const adminAccount = {
    idAdmin: makeId('adm'),
    nom: cleanNom,
    email: cleanEmail,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  db.adminAccount = adminAccount;
  recordAudit(
    db,
    db.organisations[0].idOrg,
    adminAccount.idAdmin,
    'Initialisation accès Équipe Optimus',
    '—',
    `${cleanNom} (${cleanEmail})`
  );
  saveDb(db);

  const sessionUser: TeamSessionUser = {
    idAdmin: adminAccount.idAdmin,
    nom: adminAccount.nom,
    email: adminAccount.email,
    role: 'admin_caex',
  };
  const token = createTeamSession(sessionUser);
  res.status(201).json({
    token,
    dashboard: buildTeamDashboard(db, sessionUser),
  });
});

app.post('/api/team/login', (req, res) => {
  const db = loadDb();
  const envPasscode = getEnvAdminPasscode();
  const { email, password } = req.body as { email?: string; password?: string };
  const rawPassword = String(password ?? '');
  const cleanEmail = String(email ?? '').trim().toLowerCase();

  if (!rawPassword) {
    return res.status(400).json({ error: 'Saisissez votre mot de passe ou code d’accès.' });
  }

  if (envPasscode) {
    if (!timingSafeStringEqual(rawPassword, envPasscode)) {
      return res.status(401).json({ error: 'Code d’accès Équipe Optimus invalide.' });
    }
    const sessionUser: TeamSessionUser = {
      idAdmin: db.adminAccount?.idAdmin ?? 'adm-env',
      nom: db.adminAccount?.nom ?? 'Équipe Optimus',
      email: cleanEmail || db.adminAccount?.email || 'equipe@optimus-caex.local',
      role: 'admin_caex',
    };
    const token = createTeamSession(sessionUser);
    return res.json({
      token,
      dashboard: buildTeamDashboard(db, sessionUser),
    });
  }

  if (!db.adminAccount) {
    return res.status(400).json({
      error: 'Aucun compte équipe configuré. Utilisez le formulaire de première configuration.',
    });
  }

  const emailMatches =
    !cleanEmail || db.adminAccount.email.toLowerCase() === cleanEmail;
  const passwordMatches = verifyPassword(
    rawPassword,
    db.adminAccount.passwordSalt,
    db.adminAccount.passwordHash
  );

  if (!emailMatches || !passwordMatches) {
    return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
  }

  const sessionUser: TeamSessionUser = {
    idAdmin: db.adminAccount.idAdmin,
    nom: db.adminAccount.nom,
    email: db.adminAccount.email,
    role: 'admin_caex',
  };
  const token = createTeamSession(sessionUser);
  res.json({
    token,
    dashboard: buildTeamDashboard(db, sessionUser),
  });
});

app.post('/api/team/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) teamSessions.delete(token);
  res.json({ ok: true });
});

app.get('/api/team/overview', (req, res) => {
  const admin = requireTeamAuth(req, res);
  if (!admin) return;
  const db = loadDb();
  res.json(buildTeamDashboard(db, admin));
});

app.patch('/api/team/licences/:idOrg', (req, res) => {
  const admin = requireTeamAuth(req, res);
  if (!admin) return;

  const db = loadDb();
  const org = db.organisations.find((o) => o.idOrg === req.params.idOrg);
  const lic = db.licences.find((l) => l.idOrg === req.params.idOrg);
  if (!org || !lic) {
    return res.status(404).json({ error: 'Licence ou organisation introuvable.' });
  }

  const oldSnap = `${lic.etat} · Max ${lic.optionMax ? 'actif' : 'inactif'} · échéance ${lic.echeance}`;
  const { etat, optionMax, echeance, quotaMaxLimite } = req.body as {
    etat?: LicenceEtat;
    optionMax?: boolean;
    echeance?: string;
    quotaMaxLimite?: number;
  };

  if (etat && ['essai', 'active', 'expiree', 'annulee'].includes(etat)) {
    lic.etat = etat;
  }
  if (typeof optionMax === 'boolean') {
    lic.optionMax = optionMax;
    if (
      optionMax &&
      (lic.quotaMaxLimite === 0 || (lic.etat === 'active' && lic.quotaMaxLimite <= TRIAL_MAX_QUOTA))
    ) {
      lic.quotaMaxLimite = PROMAX_MONTHLY_QUOTA;
    }
  }
  if (typeof echeance === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(echeance)) {
    lic.echeance = echeance;
  }
  if (
    quotaMaxLimite !== undefined &&
    Number.isFinite(Number(quotaMaxLimite)) &&
    Number(quotaMaxLimite) >= 0
  ) {
    lic.quotaMaxLimite = Math.floor(Number(quotaMaxLimite));
  }

  recordAudit(
    db,
    org.idOrg,
    admin.idAdmin,
    'Licence modifiée (CAEX)',
    oldSnap,
    `${lic.etat} · Max ${lic.optionMax ? 'actif' : 'inactif'} · échéance ${lic.echeance}`
  );
  saveDb(db);
  res.json(buildTeamDashboard(db, admin));
});

app.post('/api/team/payments', (req, res) => {
  const admin = requireTeamAuth(req, res);
  if (!admin) return;

  const db = loadDb();
  const { idOrg, montantUsd, periode, reference, activerMax, activerLicence } = req.body as {
    idOrg?: string;
    montantUsd?: number;
    periode?: string;
    reference?: string;
    activerMax?: boolean;
    activerLicence?: boolean;
  };

  const org = db.organisations.find((o) => o.idOrg === idOrg);
  const lic = db.licences.find((l) => l.idOrg === idOrg);
  if (!org || !lic) {
    return res.status(404).json({ error: 'Organisation introuvable.' });
  }

  const amount = Math.round(Number(montantUsd) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Le montant du paiement doit être positif.' });
  }
  const cleanRef = String(reference ?? '').trim();
  if (!cleanRef) {
    return res.status(400).json({ error: 'La référence de paiement est obligatoire.' });
  }

  const cleanPeriode = String(periode ?? 'Pro · 12 mois').trim() || 'Pro · 12 mois';
  const durationDays = resolvePlanDurationDays(cleanPeriode);
  const debut = todayDateOnly();
  const fin = durationDays === null ? lic.echeance : dateOnlyDaysOffset(durationDays);
  lic.paiements.unshift({
    idPaiement: makeId('payab'),
    idLicence: lic.idLicence,
    montantUsd: amount,
    periode: cleanPeriode,
    debut,
    fin,
    reference: cleanRef,
    valide: true,
  });

  if (activerLicence !== false) {
    lic.etat = 'active';
    if (durationDays !== null) {
      lic.echeance = fin;
    }
  }
  if (activerMax) {
    lic.optionMax = true;
    if (lic.quotaMaxLimite === 0 || lic.quotaMaxLimite <= TRIAL_MAX_QUOTA) {
      lic.quotaMaxLimite = PROMAX_MONTHLY_QUOTA;
    }
  }

  recordAudit(
    db,
    org.idOrg,
    admin.idAdmin,
    'Paiement abonnement validé',
    '—',
    `${amount.toFixed(2).replace('.', ',')} $ · ${cleanPeriode} · ${cleanRef} · échéance ${lic.echeance}`
  );
  saveDb(db);
  res.status(201).json(buildTeamDashboard(db, admin));
});

app.post('/api/team/organisations', (req, res) => {
  const admin = requireTeamAuth(req, res);
  if (!admin) return;

  const db = loadDb();
  const { nom, type, devise, patronNom, patronTelephone } = req.body as {
    nom?: string;
    type?: string;
    devise?: string;
    patronNom?: string;
    patronTelephone?: string;
  };

  const cleanNom = String(nom ?? '').trim();
  const cleanPatron = String(patronNom ?? '').trim();
  if (!cleanNom || !cleanPatron) {
    return res.status(400).json({
      error: 'Le nom du commerce et le nom du patron sont obligatoires.',
    });
  }

  const idOrg = makeId('org');
  db.organisations.push({
    idOrg,
    nom: cleanNom,
    type: String(type ?? 'Commerce général').trim() || 'Commerce général',
    devise: 'CDF',
  });
  db.licences.push({
    idLicence: makeId('lic'),
    idOrg,
    formule: 'pro',
    optionMax: true,
    etat: 'essai',
    echeance: dateOnlyDaysOffset(TRIAL_DAYS),
    quotaMaxUtilise: 0,
    quotaMaxLimite: TRIAL_MAX_QUOTA,
    paiements: [],
  });
  db.utilisateurs.push({
    idUser: makeId('usr'),
    idOrg,
    nom: cleanPatron,
    telephone: String(patronTelephone ?? '').trim(),
    role: 'patron',
    actif: true,
  });
  db.categories.push({ idCat: makeId('cat'), idOrg, nom: 'Général' });
  db.productSeqByOrg[idOrg] = 0;
  db.saleSeqByOrg[idOrg] = 0;
  db.conversations[idOrg] = [];

  recordAudit(
    db,
    idOrg,
    admin.idAdmin,
    'Création organisation (CAEX)',
    '—',
    `${cleanNom} · Patron : ${cleanPatron} (Essai 14 j)`
  );
  saveDb(db);
  res.status(201).json(buildTeamDashboard(db, admin));
});

app.patch('/api/team/organisations/:idOrg/patron-credentials', (req, res) => {
  const admin = requireTeamAuth(req, res);
  if (!admin) return;

  const { email, password } = req.body as { email?: string; password?: string };
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = String(password ?? '');

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Indiquez une adresse e-mail valide pour le patron.' });
  }
  if (rawPassword.length < 8) {
    return res.status(400).json({
      error: 'Le mot de passe doit contenir au moins 8 caractères.',
    });
  }

  const db = loadDb();
  const patron = db.utilisateurs.find(
    (u) => u.idOrg === req.params.idOrg && u.role === 'patron'
  );
  if (!patron) {
    return res.status(404).json({ error: 'Patron introuvable pour ce commerce.' });
  }
  const conflict = db.utilisateurs.find(
    (u) => u.idUser !== patron.idUser && u.email && u.email.toLowerCase() === cleanEmail
  );
  if (conflict) {
    return res.status(409).json({
      error: 'Cette adresse e-mail est déjà attribuée à un autre compte.',
    });
  }

  const { salt, hash } = hashPassword(rawPassword);
  patron.email = cleanEmail;
  patron.passwordSalt = salt;
  patron.passwordHash = hash;

  recordAudit(
    db,
    patron.idOrg,
    admin.idAdmin,
    'Identifiants patron définis (CAEX)',
    '—',
    `${patron.nom} (${cleanEmail})`
  );
  saveDb(db);
  res.json(buildTeamDashboard(db, admin));
});

app.post('/api/team/reset', (req, res) => {
  const admin = requireTeamAuth(req, res);
  if (!admin) return;
  const db = resetDb();
  recordAudit(
    db,
    db.organisations[0].idOrg,
    admin.idAdmin,
    'Réinitialisation données démo',
    '—',
    'Exécutée par l’Équipe Optimus'
  );
  saveDb(db);
  res.json(buildTeamDashboard(db, admin));
});

// Add merchandise (creates new product with generated code OR adds stock to existing product) — PATRON ONLY
app.post('/api/merchandise', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();

  const {
    mode,
    idProduit,
    nom,
    idCat,
    nouvelleCategorie,
    uniteBase,
    prixAchat,
    prixVente,
    seuilAlerte,
    quantite,
    idFour,
    note,
  } = req.body as {
    mode: 'new' | 'existing';
    idProduit?: string;
    nom?: string;
    idCat?: string;
    nouvelleCategorie?: string;
    uniteBase?: string;
    prixAchat?: number;
    prixVente?: number;
    seuilAlerte?: number;
    quantite: number;
    idFour?: string;
    note?: string;
  };

  const qty = Number(quantite);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'La quantité reçue doit être strictement positive.' });
  }

  let product = mode === 'existing'
    ? db.produits.find((p) => p.idOrg === orgId && p.idProduit === idProduit)
    : undefined;

  let purchasePrice = 0;

  if (mode === 'existing') {
    if (!product) {
      return res.status(404).json({ error: 'Produit introuvable dans cette organisation.' });
    }
    purchasePrice =
      prixAchat !== undefined && Number(prixAchat) > 0 ? Number(prixAchat) : product.prixAchat;
    if (prixAchat !== undefined && Number(prixAchat) > 0) {
      product.prixAchat = purchasePrice;
    }
  } else {
    const cleanNom = String(nom ?? '').trim();
    const pAchat = Number(prixAchat);
    const rawVente = Number(prixVente);
    const pVente = Number.isFinite(rawVente) && rawVente > 0 ? rawVente : pAchat;
    const seuil = Number(seuilAlerte ?? 5);

    if (!cleanNom) {
      return res.status(400).json({ error: 'Le nom de la marchandise est obligatoire.' });
    }
    if (!Number.isFinite(pAchat) || pAchat < 0) {
      return res.status(400).json({ error: 'Le prix initial doit être valide.' });
    }

    let resolvedCatId = idCat || '';
    const customCat = String(nouvelleCategorie ?? '').trim();
    if (customCat) {
      const existingCat = db.categories.find(
        (c) => c.idOrg === orgId && c.nom.toLowerCase() === customCat.toLowerCase()
      );
      if (existingCat) {
        resolvedCatId = existingCat.idCat;
      } else {
        const newCat = { idCat: makeId('cat'), idOrg: orgId, nom: customCat };
        db.categories.push(newCat);
        resolvedCatId = newCat.idCat;
      }
    }
    if (!resolvedCatId) {
      resolvedCatId = db.categories.find((c) => c.idOrg === orgId)?.idCat ?? makeId('cat');
    }

    const resolvedCatName =
      db.categories.find((c) => c.idOrg === orgId && c.idCat === resolvedCatId)?.nom ??
      (customCat || 'GEN');
    const codeProduit = nextProductCode(db, orgId, resolvedCatName);
    product = {
      idProduit: makeId('prd'),
      idOrg: orgId,
      idCat: resolvedCatId,
      codeProduit,
      nom: cleanNom,
      uniteBase: String(uniteBase ?? 'unité').trim() || 'unité',
      prixAchat: pAchat,
      prixVente: pVente,
      seuilAlerte: Number.isFinite(seuil) && seuil >= 0 ? Math.floor(seuil) : 5,
      actif: true,
    };
    db.produits.push(product);
    purchasePrice = pAchat;
  }

  const ajoutId = makeId('aj');
  const now = new Date().toISOString();
  const total = Math.round(qty * purchasePrice * 100) / 100;

  db.ajouts.push({
    idAjout: ajoutId,
    idOrg: orgId,
    idFour: idFour || null,
    idUser: user.idUser,
    dateAjout: now,
    total,
    note: String(note ?? '').trim() || 'Ajout de marchandises',
    lignes: [
      {
        idLigne: makeId('la'),
        idAjout: ajoutId,
        idProduit: product.idProduit,
        quantite: qty,
        prixAchat: purchasePrice,
      },
    ],
  });

  db.mouvements.push({
    idMvt: makeId('mvt'),
    idOrg: orgId,
    idProduit: product.idProduit,
    idUser: user.idUser,
    type: 'entree_ajout',
    quantite: qty,
    dateMvt: now,
    motif: String(note ?? '').trim() || 'Ajout marchandise (patron)',
    sourceType: 'ajout',
    sourceId: ajoutId,
  });

  recordAudit(
    db,
    orgId,
    user.idUser,
    mode === 'new' ? 'Nouveau produit & entrée stock' : 'Ajout marchandise',
    mode === 'new' ? '—' : `${product.codeProduit} (${computeProductStock(db, orgId, product.idProduit) - qty})`,
    `${product.codeProduit} · ${product.nom} (+${qty} ${product.uniteBase})`
  );

  saveDb(db);
  res.status(201).json({
    codeProduit: product.codeProduit,
    nouveauStock: computeProductStock(db, orgId, product.idProduit),
    workspace: buildBootstrap(db, orgId, role, user.idUser),
  });
});

// Update product pricing / threshold / active status — PATRON ONLY
app.patch('/api/products/:idProduit', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();
  const product = db.produits.find(
    (p) => p.idOrg === orgId && p.idProduit === req.params.idProduit
  );
  if (!product) return res.status(404).json({ error: 'Produit introuvable.' });

  const oldSnap = `${product.nom} · Cat ${product.idCat} · Unité ${product.uniteBase} · Achat ${product.prixAchat} · Vente ${product.prixVente} · Seuil ${product.seuilAlerte}`;
  const {
    nom,
    idCat,
    nouvelleCategorie,
    uniteBase,
    prixAchat,
    prixVente,
    seuilAlerte,
    actif,
  } = req.body as Partial<{
    nom: string;
    idCat: string;
    nouvelleCategorie: string;
    uniteBase: string;
    prixAchat: number;
    prixVente: number;
    seuilAlerte: number;
    actif: boolean;
  }>;

  if (typeof nom === 'string' && nom.trim()) product.nom = nom.trim();
  const customCat = typeof nouvelleCategorie === 'string' ? nouvelleCategorie.trim() : '';
  if (customCat) {
    const existingCat = db.categories.find(
      (c) => c.idOrg === orgId && c.nom.toLowerCase() === customCat.toLowerCase()
    );
    if (existingCat) {
      product.idCat = existingCat.idCat;
    } else {
      const newCat = { idCat: makeId('cat'), idOrg: orgId, nom: customCat };
      db.categories.push(newCat);
      product.idCat = newCat.idCat;
    }
  } else if (typeof idCat === 'string' && idCat.trim()) {
    const validCat = db.categories.find((c) => c.idOrg === orgId && c.idCat === idCat.trim());
    if (validCat) {
      product.idCat = validCat.idCat;
    }
  }
  if (typeof uniteBase === 'string' && uniteBase.trim()) {
    product.uniteBase = uniteBase.trim();
  }
  if (prixAchat !== undefined && Number.isFinite(Number(prixAchat)) && Number(prixAchat) >= 0) {
    product.prixAchat = Number(prixAchat);
  }
  if (prixVente !== undefined && Number.isFinite(Number(prixVente)) && Number(prixVente) > 0) {
    product.prixVente = Number(prixVente);
  }
  if (seuilAlerte !== undefined && Number.isFinite(Number(seuilAlerte)) && Number(seuilAlerte) >= 0) {
    product.seuilAlerte = Math.floor(Number(seuilAlerte));
  }
  if (typeof actif === 'boolean') product.actif = actif;

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Modification produit',
    oldSnap,
    `${product.nom} · Cat ${product.idCat} · Unité ${product.uniteBase} · Achat ${product.prixAchat} · Vente ${product.prixVente} · Seuil ${product.seuilAlerte}`
  );
  saveDb(db);
  res.json(buildBootstrap(db, orgId, role, user.idUser));
});

// Delete a product — PATRON ONLY (historical sales/movements remain intact via fallback labels)
app.delete('/api/products/:idProduit', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();
  const idx = db.produits.findIndex(
    (p) => p.idOrg === orgId && p.idProduit === req.params.idProduit
  );
  if (idx === -1) return res.status(404).json({ error: 'Produit introuvable.' });

  const [removed] = db.produits.splice(idx, 1);
  db.conditionnements = db.conditionnements.filter((c) => c.idProduit !== removed.idProduit);

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Suppression marchandise',
    `${removed.codeProduit} · ${removed.nom}`,
    'Supprimé du catalogue'
  );
  saveDb(db);
  res.json(buildBootstrap(db, orgId, role, user.idUser));
});

// Manual stock correction (creates new signed movement with mandatory motif) — PATRON ONLY
app.post('/api/movements/correction', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();
  const { idProduit, quantite, motif } = req.body as {
    idProduit: string;
    quantite: number;
    motif: string;
  };

  const product = db.produits.find((p) => p.idOrg === orgId && p.idProduit === idProduit);
  if (!product) return res.status(404).json({ error: 'Produit introuvable.' });

  const qty = Number(quantite);
  const cleanMotif = String(motif ?? '').trim();
  if (!Number.isFinite(qty) || qty === 0) {
    return res.status(400).json({ error: 'La correction doit être un nombre non nul (+ ou -).' });
  }
  if (!cleanMotif) {
    return res.status(400).json({ error: 'Un motif est obligatoire pour toute correction de stock.' });
  }

  const currentStock = computeProductStock(db, orgId, idProduit);
  if (currentStock + qty < 0) {
    return res.status(400).json({
      error: `Correction refusée : le stock ne peut pas devenir négatif (actuel : ${currentStock}).`,
    });
  }

  db.mouvements.push({
    idMvt: makeId('mvt'),
    idOrg: orgId,
    idProduit,
    idUser: user.idUser,
    type: 'correction',
    quantite: qty,
    dateMvt: new Date().toISOString(),
    motif: cleanMotif,
    sourceType: 'correction',
    sourceId: makeId('cor'),
  });

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Correction de stock',
    `${product.codeProduit} : ${currentStock}`,
    `${currentStock + qty} (${qty > 0 ? '+' : ''}${qty} · ${cleanMotif})`
  );

  saveDb(db);
  res.status(201).json(buildBootstrap(db, orgId, role, user.idUser));
});

// Record multi-line purchase linked directly to inventory movements — PATRON ONLY
app.post('/api/purchases', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();
  const {
    lignes,
    idFour,
    nouveauFournisseurNom,
    nouveauFournisseurTelephone,
    note,
    dateAjout,
  } = req.body as {
    lignes: Array<{ idProduit: string; quantite: number; prixAchat?: number }>;
    idFour?: string;
    nouveauFournisseurNom?: string;
    nouveauFournisseurTelephone?: string;
    note?: string;
    dateAjout?: string;
  };

  if (!Array.isArray(lignes) || lignes.length === 0) {
    return res.status(400).json({ error: 'Ajoutez au moins une marchandise achetée.' });
  }

  let resolvedFourId: string | null = idFour || null;
  if (resolvedFourId) {
    const existingFour = db.fournisseurs.find(
      (f) => f.idOrg === orgId && f.idFour === resolvedFourId
    );
    if (!existingFour) {
      resolvedFourId = null;
    }
  } else {
    const customFourName = String(nouveauFournisseurNom ?? '').trim();
    if (customFourName) {
      const existingByName = db.fournisseurs.find(
        (f) => f.idOrg === orgId && f.nom.toLowerCase() === customFourName.toLowerCase()
      );
      if (existingByName) {
        resolvedFourId = existingByName.idFour;
      } else {
        const newFour = {
          idFour: makeId('four'),
          idOrg: orgId,
          nom: customFourName,
          telephone: String(nouveauFournisseurTelephone ?? '').trim(),
        };
        db.fournisseurs.push(newFour);
        resolvedFourId = newFour.idFour;
      }
    }
  }

  const normalizedLines: Array<{
    product: (typeof db.produits)[number];
    quantite: number;
    prixAchat: number;
  }> = [];

  for (const l of lignes) {
    const p = db.produits.find((x) => x.idOrg === orgId && x.idProduit === l.idProduit);
    if (!p) {
      return res.status(404).json({ error: 'Une marchandise sélectionnée est introuvable.' });
    }
    const qty = Number(l.quantite);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res
        .status(400)
        .json({ error: `La quantité achetée pour « ${p.nom} » doit être supérieure à zéro.` });
    }
    const unitPrice =
      l.prixAchat !== undefined && l.prixAchat !== null && Number.isFinite(Number(l.prixAchat))
        ? Number(l.prixAchat)
        : p.prixAchat;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return res
        .status(400)
        .json({ error: `Le prix d’achat pour « ${p.nom} » doit être valide.` });
    }
    normalizedLines.push({ product: p, quantite: qty, prixAchat: unitPrice });
  }

  const ajoutId = makeId('aj');
  const nowDate = new Date();
  let ajoutDateIso = nowDate.toISOString();
  if (typeof dateAjout === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateAjout)) {
    const [yy, mm, dd] = dateAjout.split('-').map(Number);
    const localMatch =
      yy === nowDate.getFullYear() &&
      mm === nowDate.getMonth() + 1 &&
      dd === nowDate.getDate();
    if (!localMatch) {
      const custom = new Date(
        yy,
        mm - 1,
        dd,
        nowDate.getHours(),
        nowDate.getMinutes(),
        nowDate.getSeconds(),
        nowDate.getMilliseconds()
      );
      if (!Number.isNaN(custom.getTime())) {
        ajoutDateIso = custom.toISOString();
      }
    }
  }
  const now = ajoutDateIso;
  const cleanNote = String(note ?? '').trim();
  const supplierName = resolvedFourId
    ? db.fournisseurs.find((f) => f.idFour === resolvedFourId)?.nom ?? ''
    : '';
  const defaultMotif = supplierName ? `Achat · ${supplierName}` : 'Achat de marchandises';
  const finalMotif = cleanNote || defaultMotif;

  const ajoutLignes = normalizedLines.map(({ product, quantite, prixAchat }) => {
    product.prixAchat = prixAchat;
    return {
      idLigne: makeId('la'),
      idAjout: ajoutId,
      idProduit: product.idProduit,
      quantite,
      prixAchat,
    };
  });

  const total = Math.round(
    ajoutLignes.reduce((sum, l) => sum + l.quantite * l.prixAchat, 0) * 100
  ) / 100;

  db.ajouts.push({
    idAjout: ajoutId,
    idOrg: orgId,
    idFour: resolvedFourId,
    idUser: user.idUser,
    dateAjout: now,
    total,
    note: finalMotif,
    lignes: ajoutLignes,
  });

  for (const { product, quantite } of normalizedLines) {
    db.mouvements.push({
      idMvt: makeId('mvt'),
      idOrg: orgId,
      idProduit: product.idProduit,
      idUser: user.idUser,
      type: 'entree_ajout',
      quantite,
      dateMvt: now,
      motif: finalMotif,
      sourceType: 'ajout',
      sourceId: ajoutId,
    });
  }

  const totalUnits = normalizedLines.reduce((sum, l) => sum + l.quantite, 0);
  recordAudit(
    db,
    orgId,
    user.idUser,
    'Achat de marchandises',
    supplierName || 'Fournisseur non précisé',
    `${normalizedLines.length} article${normalizedLines.length > 1 ? 's' : ''} (+${totalUnits} unité${totalUnits > 1 ? 's' : ''}) · ${total}`
  );

  saveDb(db);
  res.status(201).json({
    idAjout: ajoutId,
    total,
    nbArticles: normalizedLines.length,
    totalUnites: totalUnits,
    workspace: buildBootstrap(db, orgId, role, user.idUser),
  });
});

// Record sale (checks negative stock!) — PATRON & EMPLOYE
app.post('/api/sales', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();

  const {
    lignes,
    mode,
    idClient,
    nouveauClientNom,
    nouveauClientTelephone,
    montantPaye,
    montantRecu,
    dateLimite,
    dateVente,
  } = req.body as {
    lignes: Array<{ idProduit: string; quantite: number; prixUnitaire?: number }>;
    mode: PaymentMode;
    idClient?: string;
    nouveauClientNom?: string;
    nouveauClientTelephone?: string;
    montantPaye?: number;
    montantRecu?: number;
    dateLimite?: string;
    dateVente?: string;
  };

  if (!Array.isArray(lignes) || lignes.length === 0) {
    return res.status(400).json({ error: 'Ajoutez au moins un article pour enregistrer la vente.' });
  }

  // Aggregate requested quantities per product to catch duplicate lines pushing stock negative
  const totalsByProduct = new Map<string, number>();
  for (const l of lignes) {
    const q = Number(l.quantite);
    if (!Number.isFinite(q) || q <= 0) {
      return res.status(400).json({ error: 'Chaque quantité vendue doit être supérieure à zéro.' });
    }
    if (l.prixUnitaire !== undefined) {
      const pu = Number(l.prixUnitaire);
      if (!Number.isFinite(pu) || pu < 0) {
        return res.status(400).json({ error: 'Le prix unitaire doit être un nombre valide.' });
      }
    }
    totalsByProduct.set(l.idProduit, (totalsByProduct.get(l.idProduit) ?? 0) + q);
  }

  for (const [idProduit, reqQty] of totalsByProduct.entries()) {
    const p = db.produits.find((x) => x.idOrg === orgId && x.idProduit === idProduit);
    if (!p) {
      return res.status(404).json({ error: 'Un produit sélectionné est introuvable.' });
    }
    const stock = computeProductStock(db, orgId, idProduit);
    if (reqQty > stock) {
      return res.status(400).json({
        error: `Vente refusée : stock insuffisant pour ${p.nom} (disponible : ${stock} ${p.uniteBase}, demandé : ${reqQty}).`,
      });
    }
  }

  if (role !== 'patron') {
    for (const l of lignes) {
      if (l.prixUnitaire === undefined) continue;
      const p = db.produits.find((x) => x.idOrg === orgId && x.idProduit === l.idProduit);
      if (!p) continue;
      const customPrice = Number(l.prixUnitaire);
      if (Number.isFinite(customPrice) && Math.abs(customPrice - p.prixVente) > 0.005) {
        return res.status(403).json({
          error: `Vente refusée : un employé ne peut pas modifier le prix de vente de ${p.nom}.`,
        });
      }
    }
  }

  const cleanClientName = String(nouveauClientNom ?? '').trim();
  const nowDate = new Date();
  let saleDateIso = nowDate.toISOString();
  if (typeof dateVente === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateVente)) {
    const [yy, mm, dd] = dateVente.split('-').map(Number);
    const localMatch =
      yy === nowDate.getFullYear() &&
      mm === nowDate.getMonth() + 1 &&
      dd === nowDate.getDate();
    if (!localMatch) {
      const custom = new Date(
        yy,
        mm - 1,
        dd,
        nowDate.getHours(),
        nowDate.getMinutes(),
        nowDate.getSeconds(),
        nowDate.getMilliseconds()
      );
      if (!Number.isNaN(custom.getTime())) {
        saleDateIso = custom.toISOString();
      }
    }
  }

  const now = saleDateIso;
  const saleId = makeId('vnt');
  const numero = nextSaleNumber(db, orgId);

  const saleLines = lignes.map((l) => {
    const p = db.produits.find((x) => x.idOrg === orgId && x.idProduit === l.idProduit)!;
    const customPrice = l.prixUnitaire !== undefined ? Number(l.prixUnitaire) : NaN;
    const prixUnitaire =
      role === 'patron' && Number.isFinite(customPrice) && customPrice >= 0
        ? Math.round(customPrice * 100) / 100
        : p.prixVente;
    return {
      idLigne: makeId('lv'),
      idVente: saleId,
      idProduit: p.idProduit,
      quantite: Number(l.quantite),
      prixUnitaire,
    };
  });

  const total = Math.round(saleLines.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0) * 100) / 100;
  const parsedRecuInput = montantRecu !== undefined ? Number(montantRecu) : NaN;
  const hasExplicitRecu = Number.isFinite(parsedRecuInput) && parsedRecuInput >= 0;
  const isCredit = mode === 'credit' || (hasExplicitRecu && parsedRecuInput < total);
  const rawCashReceived = hasExplicitRecu
    ? Math.round(parsedRecuInput * 100) / 100
    : isCredit
      ? Math.max(0, Math.round(Number(montantPaye ?? 0) * 100) / 100)
      : total;
  const paidAmount = Math.max(0, Math.min(total, rawCashReceived));
  const monnaieRendue = Math.max(0, Math.round((rawCashReceived - total) * 100) / 100);
  const remainingDebt = Math.round((total - paidAmount) * 100) / 100;

  let resolvedClientId: string | null = idClient || null;
  if (remainingDebt > 0 && !resolvedClientId && !cleanClientName) {
    return res.status(400).json({ error: 'Le nom du client est obligatoire lorsque le montant reçu est inférieur au total.' });
  }
  if (remainingDebt > 0 && !dateLimite) {
    return res.status(400).json({ error: 'Indiquez la date limite de remboursement pour la dette.' });
  }

  if (!resolvedClientId && cleanClientName) {
    const newClient = {
      idClient: makeId('cli'),
      idOrg: orgId,
      nom: cleanClientName,
      telephone: String(nouveauClientTelephone ?? '').trim(),
    };
    db.clients.push(newClient);
    resolvedClientId = newClient.idClient;
  }

  db.ventes.push({
    idVente: saleId,
    idOrg: orgId,
    idClient: resolvedClientId,
    idUser: user.idUser,
    numero,
    dateVente: now,
    total,
    montantRecu: rawCashReceived,
    monnaieRendue,
    statut: remainingDebt > 0 ? 'credit' : 'payee',
    lignes: saleLines,
    paiements:
      paidAmount > 0
        ? [
            {
              idPaiement: makeId('pay'),
              idVente: saleId,
              montant: paidAmount,
              mode: 'especes',
              datePaiement: now,
            },
          ]
        : [],
  });

  for (const sl of saleLines) {
    db.mouvements.push({
      idMvt: makeId('mvt'),
      idOrg: orgId,
      idProduit: sl.idProduit,
      idUser: user.idUser,
      type: 'sortie_vente',
      quantite: -sl.quantite,
      dateMvt: now,
      motif: `Vente ${numero}`,
      sourceType: 'vente',
      sourceId: saleId,
    });
  }

  if (remainingDebt > 0 && resolvedClientId) {
    db.dettes.push({
      idDette: makeId('det'),
      idOrg: orgId,
      idClient: resolvedClientId,
      idVente: saleId,
      idUser: user.idUser,
      montantInitial: remainingDebt,
      dateLimite: dateLimite || todayDateOnly(),
      note: `Créée depuis la vente ${numero}`,
      creeLe: now,
      remboursements: [],
    });
  }

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Vente enregistrée',
    '—',
    `${numero} · ${Math.round(total).toLocaleString('fr-FR')} FC (${remainingDebt > 0 ? `reçu ${Math.round(paidAmount).toLocaleString('fr-FR')} FC, reste ${Math.round(remainingDebt).toLocaleString('fr-FR')} FC en dette` : 'espèces'})`
  );

  saveDb(db);
  res.status(201).json({
    idVente: saleId,
    numero,
    total,
    workspace: buildBootstrap(db, orgId, role, user.idUser),
  });
});

// Create standalone debt — PATRON & EMPLOYE
app.post('/api/debts', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();

  const {
    idClient,
    nouveauClientNom,
    nouveauClientTelephone,
    montantInitial,
    dateLimite,
    note,
    articles,
  } = req.body as {
    idClient?: string;
    nouveauClientNom?: string;
    nouveauClientTelephone?: string;
    montantInitial?: number;
    dateLimite: string;
    note?: string;
    articles?: Array<{
      idProduit?: string;
      codeProduit?: string;
      nom?: string;
      quantite?: number;
      prixUnitaire?: number;
      montantTotal?: number;
    }>;
  };

  const productsByCode = new Map(
    db.produits
      .filter((p) => p.idOrg === orgId)
      .map((p) => [p.codeProduit.trim().toUpperCase(), p])
  );
  const productsById = new Map(
    db.produits.filter((p) => p.idOrg === orgId).map((p) => [p.idProduit, p])
  );

  const parsedArticles: Array<{
    idProduit?: string;
    codeProduit: string;
    nom: string;
    quantite: number;
    prixUnitaire?: number;
    montantTotal: number;
  }> = [];

  if (Array.isArray(articles)) {
    for (const raw of articles) {
      const rawCode = String(raw?.codeProduit ?? '').trim().toUpperCase();
      const rawNom = String(raw?.nom ?? '').trim();
      const qty = Number(raw?.quantite);
      const rawUnitPrice = raw?.prixUnitaire !== undefined ? Number(raw.prixUnitaire) : NaN;
      const hasUnitPrice = Number.isFinite(rawUnitPrice) && rawUnitPrice > 0;
      const rawLineTotal = Number(raw?.montantTotal);
      const computedTotal =
        hasUnitPrice && Number.isFinite(qty) && qty > 0
          ? Math.round(rawUnitPrice * qty * 100) / 100
          : Math.round(rawLineTotal * 100) / 100;

      // Skip completely blank lines
      if (!rawCode && !rawNom && !hasUnitPrice && (!Number.isFinite(rawLineTotal) || rawLineTotal === 0)) {
        continue;
      }

      const matched =
        (raw?.idProduit ? productsById.get(raw.idProduit) : undefined) ||
        (rawCode ? productsByCode.get(rawCode) : undefined);

      const finalCode = rawCode || matched?.codeProduit || '—';
      const finalNom = rawNom || matched?.nom || '';

      if (!finalNom) {
        return res.status(400).json({
          error: 'Chaque marchandise doit avoir un nom (ou un code existant).',
        });
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({
          error: `La quantité de « ${finalNom} » doit être supérieure à zéro.`,
        });
      }
      if (!Number.isFinite(computedTotal) || computedTotal <= 0) {
        return res.status(400).json({
          error: `Le prix unitaire ou le montant total de « ${finalNom} » doit être positif.`,
        });
      }

      const finalUnitPrice = hasUnitPrice
        ? Math.round(rawUnitPrice * 100) / 100
        : Math.round((computedTotal / qty) * 100) / 100;

      parsedArticles.push({
        ...(matched ? { idProduit: matched.idProduit } : {}),
        codeProduit: finalCode,
        nom: finalNom,
        quantite: qty,
        prixUnitaire: finalUnitPrice,
        montantTotal: computedTotal,
      });
    }
  }

  // Validate summed stock availability for all matched catalog products before persisting
  const requestedByProduct = new Map<string, number>();
  for (const art of parsedArticles) {
    if (art.idProduit) {
      requestedByProduct.set(
        art.idProduit,
        (requestedByProduct.get(art.idProduit) ?? 0) + art.quantite
      );
    }
  }
  for (const [idProduit, reqQty] of requestedByProduct.entries()) {
    const p = productsById.get(idProduit);
    if (!p) continue;
    const stock = computeProductStock(db, orgId, idProduit);
    if (reqQty > stock) {
      return res.status(400).json({
        error: `Dette refusée : stock insuffisant pour ${p.nom} (disponible : ${stock} ${p.uniteBase}, demandé : ${reqQty}).`,
      });
    }
  }

  const articlesSum =
    parsedArticles.length > 0
      ? Math.round(parsedArticles.reduce((s, a) => s + a.montantTotal, 0) * 100) / 100
      : 0;

  const amount =
    parsedArticles.length > 0
      ? articlesSum
      : Math.round(Number(montantInitial) * 100) / 100;

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({
      error:
        Array.isArray(articles) && articles.length > 0
          ? 'Veuillez renseigner au moins une marchandise avec un montant positif.'
          : 'Le montant initial de la dette doit être positif.',
    });
  }
  if (!dateLimite) {
    return res.status(400).json({ error: 'La date limite est obligatoire.' });
  }

  let resolvedClientId = idClient || '';
  const cleanName = String(nouveauClientNom ?? '').trim();
  if (!resolvedClientId && cleanName) {
    const newClient = {
      idClient: makeId('cli'),
      idOrg: orgId,
      nom: cleanName,
      telephone: String(nouveauClientTelephone ?? '').trim(),
    };
    db.clients.push(newClient);
    resolvedClientId = newClient.idClient;
  }

  const client = db.clients.find((c) => c.idOrg === orgId && c.idClient === resolvedClientId);
  if (!client) {
    return res.status(400).json({ error: 'Sélectionnez ou créez un client débiteur.' });
  }

  const now = new Date().toISOString();
  const fallbackNote =
    parsedArticles.length > 0
      ? parsedArticles.map((a) => `${a.quantite}× ${a.nom}`).join(', ')
      : 'Dette client';

  const dette = {
    idDette: makeId('det'),
    idOrg: orgId,
    idClient: client.idClient,
    idVente: null,
    idUser: user.idUser,
    montantInitial: amount,
    dateLimite,
    note: String(note ?? '').trim() || fallbackNote,
    ...(parsedArticles.length > 0 ? { articles: parsedArticles } : {}),
    creeLe: now,
    remboursements: [],
  };
  db.dettes.push(dette);

  // Deduct stock immediately for each merchandise item matched in the catalog
  for (const [idProduit, reqQty] of requestedByProduct.entries()) {
    db.mouvements.push({
      idMvt: makeId('mvt'),
      idOrg: orgId,
      idProduit,
      idUser: user.idUser,
      type: 'sortie_vente',
      quantite: -reqQty,
      dateMvt: now,
      motif: `Dette client · ${client.nom}`,
      sourceType: 'vente',
      sourceId: dette.idDette,
    });
  }

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Dette enregistrée',
    '—',
    `${client.nom} · ${Math.round(amount).toLocaleString('fr-FR')} FC (échéance ${dateLimite})`
  );

  saveDb(db);
  res.status(201).json(buildBootstrap(db, orgId, role, user.idUser));
});

// Record repayment against a debt (refuses amount > reste!) — PATRON & EMPLOYE
app.post('/api/debts/:idDette/repayments', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();

  const dette = db.dettes.find((d) => d.idOrg === orgId && d.idDette === req.params.idDette);
  if (!dette) {
    return res.status(404).json({ error: 'Dette introuvable dans cette organisation.' });
  }

  const clientsMap = new Map(db.clients.map((c) => [c.idClient, c]));
  const usersMap = new Map(db.utilisateurs.map((u) => [u.idUser, u]));
  const before = deriveDebtView(dette, clientsMap, usersMap);

  const { montant, mode } = req.body as {
    montant: number;
    mode: Exclude<PaymentMode, 'credit'>;
  };
  const pay = Math.round(Number(montant) * 100) / 100;

  if (!Number.isFinite(pay) || pay <= 0) {
    return res.status(400).json({ error: 'Le montant du remboursement doit être positif.' });
  }
  if (pay > before.reste) {
    return res.status(400).json({
      error: `Remboursement refusé : le montant (${Math.round(pay).toLocaleString('fr-FR')} FC) dépasse le reste à payer (${Math.round(before.reste).toLocaleString('fr-FR')} FC).`,
    });
  }

  dette.remboursements.push({
    idRemb: makeId('rmb'),
    idDette: dette.idDette,
    idUser: user.idUser,
    montant: pay,
    mode: mode || 'especes',
    dateRemb: new Date().toISOString(),
  });

  const after = deriveDebtView(dette, clientsMap, usersMap);
  recordAudit(
    db,
    orgId,
    user.idUser,
    'Remboursement dette',
    `${before.clientNom} : reste ${Math.round(before.reste).toLocaleString('fr-FR')} FC`,
    `Remboursé ${Math.round(pay).toLocaleString('fr-FR')} FC · nouveau reste ${Math.round(after.reste).toLocaleString('fr-FR')} FC (${after.statut})`
  );

  saveDb(db);
  res.status(201).json(buildBootstrap(db, orgId, role, user.idUser));
});

// Inventory count validation — PATRON & EMPLOYE
app.post('/api/inventories', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();

  const { lignes, note } = req.body as {
    lignes: Array<{ idProduit: string; qteComptee: number }>;
    note?: string;
  };

  if (!Array.isArray(lignes) || lignes.length === 0) {
    return res.status(400).json({ error: 'Saisissez au moins un produit compté.' });
  }

  const invId = makeId('inv');
  const now = new Date().toISOString();
  const invLines = [];
  let ecartsCount = 0;

  for (const item of lignes) {
    const product = db.produits.find((p) => p.idOrg === orgId && p.idProduit === item.idProduit);
    if (!product) continue;
    const counted = Math.max(0, Math.floor(Number(item.qteComptee)));
    const theoretical = computeProductStock(db, orgId, product.idProduit);
    const ecart = counted - theoretical;

    invLines.push({
      idLigne: makeId('linv'),
      idInv: invId,
      idProduit: product.idProduit,
      stockTheorique: theoretical,
      qteComptee: counted,
      ecart,
    });

    if (ecart !== 0) {
      ecartsCount += 1;
      db.mouvements.push({
        idMvt: makeId('mvt'),
        idOrg: orgId,
        idProduit: product.idProduit,
        idUser: user.idUser,
        type: 'ajustement_inventaire',
        quantite: ecart,
        dateMvt: now,
        motif: `Ajustement inventaire (${String(note ?? '').trim() || 'contrôle physique'})`,
        sourceType: 'inventaire',
        sourceId: invId,
      });
    }
  }

  db.inventaires.push({
    idInv: invId,
    idOrg: orgId,
    idUser: user.idUser,
    dateInv: now,
    statut: 'valide',
    note: String(note ?? '').trim() || 'Inventaire physique',
    lignes: invLines,
  });

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Inventaire validé',
    `${invLines.length} produit(s) contrôlé(s)`,
    `${ecartsCount} écart(s) ajusté(s)`
  );

  saveDb(db);
  res.status(201).json(buildBootstrap(db, orgId, role, user.idUser));
});

// Employee management — PATRON ONLY
app.post('/api/employees', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();

  const { nom, telephone, email, password } = req.body as {
    nom: string;
    telephone: string;
    email?: string;
    password?: string;
  };
  const cleanNom = String(nom ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = String(password ?? '');

  if (!cleanNom) {
    return res.status(400).json({ error: 'Le nom de l’employé est obligatoire.' });
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Adresse e-mail employé invalide.' });
  }
  if (cleanEmail) {
    const taken = db.utilisateurs.find((u) => u.email && u.email.toLowerCase() === cleanEmail);
    if (taken) {
      return res.status(409).json({ error: 'Cette adresse e-mail est déjà utilisée.' });
    }
  }
  if (rawPassword && rawPassword.length < 8) {
    return res.status(400).json({
      error: 'Le mot de passe employé doit contenir au moins 8 caractères.',
    });
  }

  const creds = rawPassword ? hashPassword(rawPassword) : undefined;
  db.utilisateurs.push({
    idUser: makeId('usr'),
    idOrg: orgId,
    nom: cleanNom,
    telephone: String(telephone ?? '').trim(),
    email: cleanEmail || undefined,
    role: 'employe',
    actif: true,
    passwordSalt: creds?.salt,
    passwordHash: creds?.hash,
  });

  recordAudit(db, orgId, user.idUser, 'Ajout employé', '—', `${cleanNom} (Employé)`);
  saveDb(db);
  res.status(201).json(buildBootstrap(db, orgId, role, user.idUser));
});

app.patch('/api/employees/:idUser', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;
  if (!ensureWritableLicence(orgId, res)) return;

  const db = loadDb();
  const target = db.utilisateurs.find((u) => u.idOrg === orgId && u.idUser === req.params.idUser);
  if (!target) return res.status(404).json({ error: 'Employé introuvable.' });
  if (target.role === 'patron') {
    return res.status(400).json({ error: 'Impossible de désactiver le compte Patron.' });
  }

  const oldStatus = target.actif ? 'actif' : 'inactif';
  target.actif = !target.actif;

  recordAudit(
    db,
    orgId,
    user.idUser,
    'Statut employé modifié',
    `${target.nom} : ${oldStatus}`,
    `${target.nom} : ${target.actif ? 'actif' : 'inactif'}`
  );
  saveDb(db);
  res.json(buildBootstrap(db, orgId, role, user.idUser));
});

// CSV Exports (allowed even in read-only expired/cancelled mode!) — PATRON ONLY
app.get('/api/export/:type', (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;

  const db = loadDb();
  const data = buildBootstrap(db, orgId, role, user.idUser);
  const type = req.params.type;
  let rows: string[][] = [];

  if (type === 'produits') {
    rows = [
      ['Code', 'Nom', 'Catégorie', 'Unité', 'Stock', 'Seuil alerte', 'Prix achat', 'Prix vente', 'Marge unitaire'],
      ...data.produits.map((p) => [
        p.codeProduit,
        p.nom,
        p.categorieNom,
        p.uniteBase,
        String(p.stock),
        String(p.seuilAlerte),
        String(p.prixAchat ?? ''),
        String(p.prixVente),
        String(p.margeUnitaire ?? ''),
      ]),
    ];
  } else if (type === 'dettes') {
    rows = [
      ['Client', 'Téléphone', 'Montant initial', 'Remboursé', 'Reste', 'Date limite', 'Statut', 'Note'],
      ...data.dettes.map((d) => [
        d.clientNom,
        d.clientTelephone,
        String(d.montantInitial),
        String(d.totalRembourse),
        String(d.reste),
        d.dateLimite,
        d.statut,
        d.note,
      ]),
    ];
  } else if (type === 'mouvements') {
    rows = [
      ['Date', 'Code', 'Produit', 'Type', 'Quantité', 'Utilisateur', 'Motif'],
      ...data.mouvements.map((m) => [
        m.dateMvt.slice(0, 16).replace('T', ' '),
        m.codeProduit,
        m.produitNom,
        m.type,
        String(m.quantite),
        m.userNom,
        m.motif,
      ]),
    ];
  } else if (type === 'ventes') {
    rows = [
      ['Numéro', 'Date', 'Client', 'Vendeur', 'Total', 'Marge estimée', 'Statut'],
      ...data.ventes.map((v) => [
        v.numero,
        v.dateVente.slice(0, 16).replace('T', ' '),
        v.clientNom,
        v.userNom,
        String(v.total),
        String(v.margeEstimee ?? ''),
        v.statut,
      ]),
    ];
  } else {
    return res.status(400).json({ error: 'Type d’export inconnu.' });
  }

  const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="optimus-${type}-${todayDateOnly()}.csv"`
  );
  res.send(csv);
});

// Note: Demo reset & licence administration are exclusively protected under /api/team/*.

// Assistant Optimus — REAL Gemini Interactions API with read-only function calling tools!
app.post('/api/assistant', async (req, res) => {
  const auth = requireUserAuth(req, res);
  if (!auth) return;
  const { orgId, role, user } = auth;
  if (!ensurePatron(role, res)) return;

  const db = loadDb();
  const lic = db.licences.find((l) => l.idOrg === orgId);
  if (!lic || (lic.etat !== 'active' && lic.etat !== 'essai') || !lic.optionMax) {
    return res.status(403).json({
      error:
        'L’assistant Optimus exige une formule ProMax active ou un essai gratuit de 14 jours avec quota disponible.',
    });
  }
  if (lic.quotaMaxUtilise >= lic.quotaMaxLimite) {
    return res.status(429).json({
      error:
        lic.etat === 'essai'
          ? `Quota d’essai atteint (${lic.quotaMaxLimite} questions). Passez à ProMax pour continuer avec l’assistant Optimus.`
          : 'Quota mensuel de l’assistant Optimus atteint.',
    });
  }

  const question = String(req.body?.question ?? '').trim();
  if (!question) {
    return res.status(400).json({ error: 'Saisissez une question.' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error:
        'La clé API Gemini n’est pas configurée côté serveur. Vérifiez Settings > Secrets pour activer l’assistant Optimus.',
    });
  }

  const bootstrap = buildBootstrap(db, orgId, role, user.idUser);

  const tools = [
    {
      type: 'function' as const,
      name: 'get_low_stock_products',
      description: 'Retourne la liste des produits dont le stock actuel est inférieur ou égal au seuil d’alerte.',
      parameters: { type: 'object' as const, properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_daily_summary',
      description: 'Retourne le résumé financier du jour (nombre de ventes, chiffre d’affaires, marge, valeur du stock, dettes totales).',
      parameters: { type: 'object' as const, properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_overdue_and_open_debts',
      description: 'Retourne toutes les dettes clients non soldées avec le reste à payer, la date limite et si elles sont en retard.',
      parameters: { type: 'object' as const, properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_product_catalog',
      description: 'Retourne tous les produits de l’organisation avec leur code généré, stock réel calculé par mouvements, prix d’achat, prix de vente et marge.',
      parameters: { type: 'object' as const, properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_recent_movements',
      description: 'Retourne les derniers mouvements du journal de stock.',
      parameters: { type: 'object' as const, properties: {} },
    },
  ];

  const executeTool = (name: string) => {
    switch (name) {
      case 'get_low_stock_products':
        return {
          devise: bootstrap.organisation.devise,
          produitsStockBas: bootstrap.produits
            .filter((p) => p.stockBas)
            .map((p) => ({
              code: p.codeProduit,
              nom: p.nom,
              stock: p.stock,
              seuilAlerte: p.seuilAlerte,
              unite: p.uniteBase,
              prixAchat: p.prixAchat,
              reapproSuggere: Math.max(p.seuilAlerte * 2 - p.stock, 1),
            })),
        };
      case 'get_daily_summary':
        return {
          organisation: bootstrap.organisation.nom,
          devise: bootstrap.organisation.devise,
          date: todayDateOnly(),
          ...bootstrap.summary,
        };
      case 'get_overdue_and_open_debts':
        return {
          devise: bootstrap.organisation.devise,
          dettesOuvertes: bootstrap.dettes
            .filter((d) => d.reste > 0)
            .map((d) => ({
              client: d.clientNom,
              telephone: d.clientTelephone,
              montantInitial: d.montantInitial,
              rembourse: d.totalRembourse,
              reste: d.reste,
              dateLimite: d.dateLimite,
              enRetard: d.enRetard,
              statut: d.statut,
            })),
        };
      case 'get_product_catalog':
        return {
          devise: bootstrap.organisation.devise,
          produits: bootstrap.produits.map((p) => ({
            code: p.codeProduit,
            nom: p.nom,
            categorie: p.categorieNom,
            stock: p.stock,
            unite: p.uniteBase,
            seuilAlerte: p.seuilAlerte,
            prixAchat: p.prixAchat,
            prixVente: p.prixVente,
            margeUnitaire: p.margeUnitaire,
            margePct: p.margePct,
          })),
        };
      case 'get_recent_movements':
        return {
          mouvements: bootstrap.mouvements.slice(0, 15).map((m) => ({
            date: m.dateMvt.slice(0, 16).replace('T', ' '),
            code: m.codeProduit,
            produit: m.produitNom,
            type: m.type,
            quantite: m.quantite,
            motif: m.motif,
          })),
        };
      default:
        return { error: `Outil inconnu : ${name}` };
    }
  };

  const systemInstruction = `Tu es Optimus, l’assistant de gestion de stock intégré au logiciel Optimus Stock (projet CAEX) pour le commerce "${bootstrap.organisation.nom}" (devise : ${bootstrap.organisation.devise}).
Règle absolue : chaque chiffre que tu donnes doit provenir d’un appel aux outils de lecture disponibles. Ne devine et n’invente jamais aucun montant, stock ou date.
Réponds en français clair, direct, utile pour un commerçant pressé (phrases courtes, listes lisibles avec tirets, sans jargon technique ni JSON brut). Mentionne les codes produits (ex. PRD-000001) lorsque pertinent.`;

  try {
    const ai = getGeminiClient();
    const usedTools: string[] = [];

    const turn1 = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: question,
      tools,
      store: false,
    });

    let finalText = turn1.output_text ?? '';
    const functionCalls = (turn1.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call'
    );

    if (functionCalls.length > 0) {
      const resultSteps = functionCalls.map((call) => {
        if (!usedTools.includes(call.name)) usedTools.push(call.name);
        const result = executeTool(call.name);
        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(result),
        };
      });

      const turn2 = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: [
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: question }] },
          ...(turn1.steps ?? []),
          ...resultSteps,
        ],
        tools,
        store: false,
      });
      finalText = turn2.output_text ?? finalText;
    }

    if (!finalText.trim()) {
      finalText = 'Je n’ai pas pu formuler de réponse à partir des données retournées.';
    }

    const now = new Date().toISOString();
    if (!db.conversations[orgId]) db.conversations[orgId] = [];
    db.conversations[orgId].push({
      idMsg: makeId('msg'),
      role: 'user',
      texte: question,
      dateMsg: now,
    });
    db.conversations[orgId].push({
      idMsg: makeId('msg'),
      role: 'assistant',
      texte: finalText.trim(),
      dateMsg: now,
      outilsUtilises: usedTools,
    });

    lic.quotaMaxUtilise += 1;
    recordAudit(
      db,
      orgId,
      user.idUser,
      'Requête assistant Optimus',
      usedTools.length ? `Outils : ${usedTools.join(', ')}` : 'Sans outil',
      question.slice(0, 80)
    );
    saveDb(db);

    res.json({
      reponse: finalText.trim(),
      outilsUtilises: usedTools,
      workspace: buildBootstrap(db, orgId, role, user.idUser),
    });
  } catch (err) {
    console.error('Erreur Assistant Optimus:', err);
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 500;
    const message =
      status === 403 || status === 400
        ? 'La clé API Gemini est invalide ou refusée. Vérifiez Settings > Secrets.'
        : status === 429
          ? 'Quota API dépassé temporairement. Réessayez dans quelques instants.'
          : 'Erreur lors de l’appel à l’assistant Optimus.';
    res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
  }
});

// Mount Vite middleware in development or serve built dist in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur Optimus Stock actif sur http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Échec du démarrage du serveur Optimus Stock:', err);
  process.exit(1);
});
