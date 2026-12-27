import type {
  TeamDashboardData,
  TeamStatus,
  UserSessionInfo,
  WorkspaceBootstrap,
} from '../types/optimus';

export const ROBOT_HEAD_URL =
  '/assets/aistudio/BackgroundEraser_20261107_105031798_d7e8c472.png';

export const ROBOT_MASCOT_URL =
  '/assets/aistudio/BackgroundEraser_20261217_162422488_7728277a.png';

export class OfflineError extends Error {
  constructor(
    message = 'Connexion Internet requise. Aucune opération n’a été enregistrée.'
  ) {
    super(message);
    this.name = 'OfflineError';
  }
}

export class UnauthorizedError extends Error {
  constructor(message = 'Session expirée ou non authentifiée. Veuillez vous reconnecter.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export interface ApiContext {
  token: string;
  simulateOffline: boolean;
}

export interface AuthResponse {
  token: string;
  user: UserSessionInfo;
  workspace: WorkspaceBootstrap;
}

async function requestAuthJson<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status === 401) {
      throw new UnauthorizedError(data.error || undefined);
    }
    throw new Error(data.error || `Erreur serveur (${res.status}).`);
  }
  return data;
}

export function registerUser(payload: {
  orgNom: string;
  orgType: string;
  nom: string;
  email: string;
  telephone: string;
  password: string;
}): Promise<AuthResponse> {
  return requestAuthJson<AuthResponse>('/api/auth/register', '', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: {
  identifier: string;
  password: string;
}): Promise<AuthResponse> {
  return requestAuthJson<AuthResponse>('/api/auth/login', '', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutUser(token: string): Promise<{ ok: boolean }> {
  return requestAuthJson<{ ok: boolean }>('/api/auth/logout', token, {
    method: 'POST',
  });
}

export function fetchCurrentUser(token: string): Promise<{ user: UserSessionInfo }> {
  return requestAuthJson<{ user: UserSessionInfo }>('/api/auth/me', token);
}

export function startDemoPatronSession(): Promise<AuthResponse> {
  return requestAuthJson<AuthResponse>('/api/auth/demo-patron', '', {
    method: 'POST',
  });
}

async function requestJson<T>(
  url: string,
  ctx: ApiContext,
  options: RequestInit = {}
): Promise<T> {
  if (ctx.simulateOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    throw new OfflineError();
  }
  if (!ctx.token) {
    throw new UnauthorizedError();
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ctx.token}`,
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new OfflineError(
      'Serveur Optimus injoignable. Vérifiez votre connexion Internet avant de réessayer.'
    );
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status === 401) {
      throw new UnauthorizedError(data.error || undefined);
    }
    throw new Error(data.error || `Erreur serveur (${res.status}).`);
  }
  return data;
}

export function fetchWorkspace(ctx: ApiContext): Promise<WorkspaceBootstrap> {
  return requestJson<WorkspaceBootstrap>('/api/workspace', ctx);
}

export function addMerchandise(
  ctx: ApiContext,
  payload: Record<string, unknown>
): Promise<{ codeProduit: string; nouveauStock: number; workspace: WorkspaceBootstrap }> {
  return requestJson('/api/merchandise', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  ctx: ApiContext,
  idProduit: string,
  payload: Record<string, unknown>
): Promise<WorkspaceBootstrap> {
  return requestJson(`/api/products/${encodeURIComponent(idProduit)}`, ctx, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteProduct(
  ctx: ApiContext,
  idProduit: string
): Promise<WorkspaceBootstrap> {
  return requestJson(`/api/products/${encodeURIComponent(idProduit)}`, ctx, {
    method: 'DELETE',
  });
}

export function createCorrection(
  ctx: ApiContext,
  payload: { idProduit: string; quantite: number; motif: string }
): Promise<WorkspaceBootstrap> {
  return requestJson('/api/movements/correction', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordPurchase(
  ctx: ApiContext,
  payload: {
    lignes: Array<{ idProduit: string; quantite: number; prixAchat?: number }>;
    idFour?: string;
    nouveauFournisseurNom?: string;
    nouveauFournisseurTelephone?: string;
    note?: string;
    dateAjout?: string;
  }
): Promise<{
  idAjout: string;
  total: number;
  nbArticles: number;
  totalUnites: number;
  workspace: WorkspaceBootstrap;
}> {
  return requestJson('/api/purchases', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordSale(
  ctx: ApiContext,
  payload: Record<string, unknown>
): Promise<{ idVente?: string; numero: string; total: number; workspace: WorkspaceBootstrap }> {
  return requestJson('/api/sales', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createDebt(
  ctx: ApiContext,
  payload: Record<string, unknown>
): Promise<WorkspaceBootstrap> {
  return requestJson('/api/debts', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordRepayment(
  ctx: ApiContext,
  idDette: string,
  payload: { montant: number; mode: string }
): Promise<WorkspaceBootstrap> {
  return requestJson(`/api/debts/${encodeURIComponent(idDette)}/repayments`, ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitInventory(
  ctx: ApiContext,
  payload: { lignes: Array<{ idProduit: string; qteComptee: number }>; note: string }
): Promise<WorkspaceBootstrap> {
  return requestJson('/api/inventories', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function addEmployee(
  ctx: ApiContext,
  payload: { nom: string; telephone: string; email?: string; password?: string }
): Promise<WorkspaceBootstrap> {
  return requestJson('/api/employees', ctx, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function toggleEmployee(
  ctx: ApiContext,
  idUser: string
): Promise<WorkspaceBootstrap> {
  return requestJson(`/api/employees/${encodeURIComponent(idUser)}`, ctx, {
    method: 'PATCH',
  });
}

export function askAssistant(
  ctx: ApiContext,
  question: string
): Promise<{ reponse: string; outilsUtilises: string[]; workspace: WorkspaceBootstrap }> {
  return requestJson('/api/assistant', ctx, {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
}

// --- Optimus / CAEX Team Authenticated API (Bearer token kept strictly in React memory) ---

async function requestTeamJson<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erreur serveur (${res.status}).`);
  }
  return data;
}

export function fetchTeamStatus(): Promise<TeamStatus> {
  return requestTeamJson<TeamStatus>('/api/team/status', '');
}

export function setupTeamAdmin(payload: {
  nom: string;
  email: string;
  password: string;
}): Promise<{ token: string; dashboard: TeamDashboardData }> {
  return requestTeamJson('/api/team/setup', '', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginTeamAdmin(payload: {
  email?: string;
  password: string;
}): Promise<{ token: string; dashboard: TeamDashboardData }> {
  return requestTeamJson('/api/team/login', '', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutTeamAdmin(token: string): Promise<{ ok: boolean }> {
  return requestTeamJson('/api/team/logout', token, { method: 'POST' });
}

export function fetchTeamOverview(token: string): Promise<TeamDashboardData> {
  return requestTeamJson('/api/team/overview', token);
}

export function teamUpdateLicence(
  token: string,
  idOrg: string,
  payload: { etat?: string; optionMax?: boolean; echeance?: string; quotaMaxLimite?: number }
): Promise<TeamDashboardData> {
  return requestTeamJson(`/api/team/licences/${encodeURIComponent(idOrg)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function teamRecordPayment(
  token: string,
  payload: {
    idOrg: string;
    montantUsd: number;
    periode: string;
    reference: string;
    activerMax: boolean;
    activerLicence: boolean;
  }
): Promise<TeamDashboardData> {
  return requestTeamJson('/api/team/payments', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function teamCreateOrganisation(
  token: string,
  payload: {
    nom: string;
    type: string;
    devise: string;
    patronNom: string;
    patronTelephone: string;
  }
): Promise<TeamDashboardData> {
  return requestTeamJson('/api/team/organisations', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function teamSetPatronCredentials(
  token: string,
  idOrg: string,
  payload: { email?: string; password: string }
): Promise<TeamDashboardData> {
  return requestTeamJson(
    `/api/team/organisations/${encodeURIComponent(idOrg)}/patron-credentials`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function teamResetDemo(token: string): Promise<TeamDashboardData> {
  return requestTeamJson('/api/team/reset', token, { method: 'POST' });
}

export async function downloadExportCsv(
  ctx: ApiContext,
  type: 'produits' | 'dettes' | 'mouvements' | 'ventes'
): Promise<void> {
  if (ctx.simulateOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    throw new OfflineError();
  }
  if (!ctx.token) {
    throw new UnauthorizedError();
  }
  const res = await fetch(`/api/export/${type}`, {
    headers: {
      Authorization: `Bearer ${ctx.token}`,
    },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 401) {
      throw new UnauthorizedError(err.error || undefined);
    }
    throw new Error(err.error || 'Export impossible.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `optimus-${type}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
