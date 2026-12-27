import type { UserRole, Utilisateur } from '../types/optimus';

export interface MockProfileUser {
  nom: string;
  telephone: string;
  photoDataUrl: string | null;
}

export interface MockShopInfo {
  nom: string;
  adresse: string;
  logoDataUrl: string | null;
}

export interface MockEmployee {
  idUser: string;
  nom: string;
  telephone: string;
  role: 'employe';
  actif: boolean;
}

export type MockPaymentMethod = 'free' | 'mobile_money' | 'card' | 'bank_transfer';
export type MockMobileOperator = 'M-Pesa' | 'Airtel Money' | 'Orange Money' | 'Afrimoney';
export type MockCardBrand = 'Visa' | 'Mastercard' | 'American Express' | 'UnionPay';

export interface MockSubscriptionRequest {
  reference: string;
  plan: 'trial' | 'pro' | 'proMax';
  cycle: '14d' | '1m' | '3m' | '6m' | '12m';
  amountLabel: string;
  paymentMethod: MockPaymentMethod;
  operator: MockMobileOperator | null;
  cardBrand?: MockCardBrand | null;
  cardHolder?: string;
  cardLast4?: string;
  phone: string;
  transactionRef: string;
  newDueDate: string;
  createdAt: string;
}

export interface MockProfileStore {
  userById: Record<string, MockProfileUser>;
  shopByOrg: Record<string, MockShopInfo>;
  employeesByOrg: Record<string, MockEmployee[]>;
  subscriptionRequestsByOrg: Record<string, MockSubscriptionRequest[]>;
}

export const PROFILE_UPDATED_EVENT = 'optimus-profile-updated';
const STORAGE_KEY = 'optimus_mock_profile_v1';

function readStore(): MockProfileStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        userById: {},
        shopByOrg: {},
        employeesByOrg: {},
        subscriptionRequestsByOrg: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<MockProfileStore>;
    return {
      userById: parsed.userById ?? {},
      shopByOrg: parsed.shopByOrg ?? {},
      employeesByOrg: parsed.employeesByOrg ?? {},
      subscriptionRequestsByOrg: parsed.subscriptionRequestsByOrg ?? {},
    };
  } catch {
    return {
      userById: {},
      shopByOrg: {},
      employeesByOrg: {},
      subscriptionRequestsByOrg: {},
    };
  }
}

function writeStore(next: MockProfileStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
  window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT));
}

export function getMockUserProfile(
  userId: string,
  fallback: { nom: string; telephone: string }
): MockProfileUser {
  const store = readStore();
  const saved = store.userById[userId];
  return {
    nom: saved?.nom?.trim() || fallback.nom,
    telephone: saved?.telephone ?? fallback.telephone,
    photoDataUrl: saved?.photoDataUrl ?? null,
  };
}

export function updateMockUserProfile(
  userId: string,
  role: UserRole,
  fallback: { nom: string; telephone: string },
  patch: Partial<MockProfileUser>
): MockProfileUser {
  // Employees cannot edit their own profile; role is never mutable here
  if (role !== 'patron') {
    return getMockUserProfile(userId, fallback);
  }
  const store = readStore();
  const current = store.userById[userId] ?? {
    nom: fallback.nom,
    telephone: fallback.telephone,
    photoDataUrl: null,
  };
  const updated: MockProfileUser = {
    nom: patch.nom !== undefined ? patch.nom.trim() || fallback.nom : current.nom,
    telephone: patch.telephone !== undefined ? patch.telephone.trim() : current.telephone,
    photoDataUrl: patch.photoDataUrl !== undefined ? patch.photoDataUrl : current.photoDataUrl,
  };
  store.userById[userId] = updated;
  writeStore(store);
  return updated;
}

export function getMockShopInfo(
  orgId: string,
  fallbackName: string
): MockShopInfo {
  const store = readStore();
  const saved = store.shopByOrg[orgId];
  return {
    nom: saved?.nom?.trim() || fallbackName,
    adresse: saved?.adresse ?? '',
    logoDataUrl: saved?.logoDataUrl ?? null,
  };
}

export function updateMockShopInfo(
  orgId: string,
  fallbackName: string,
  patch: Partial<MockShopInfo>
): MockShopInfo {
  const store = readStore();
  const current = store.shopByOrg[orgId] ?? {
    nom: fallbackName,
    adresse: '',
    logoDataUrl: null,
  };
  const updated: MockShopInfo = {
    nom: patch.nom !== undefined ? patch.nom.trim() || fallbackName : current.nom,
    adresse: patch.adresse !== undefined ? patch.adresse.trim() : current.adresse,
    logoDataUrl: patch.logoDataUrl !== undefined ? patch.logoDataUrl : current.logoDataUrl,
  };
  store.shopByOrg[orgId] = updated;
  writeStore(store);
  return updated;
}

export function getMockEmployees(
  orgId: string,
  fallbackUsers: Utilisateur[]
): MockEmployee[] {
  const store = readStore();
  if (Object.prototype.hasOwnProperty.call(store.employeesByOrg, orgId)) {
    return store.employeesByOrg[orgId];
  }
  return fallbackUsers
    .filter((u) => u.role === 'employe')
    .map((u) => ({
      idUser: u.idUser,
      nom: u.nom,
      telephone: u.telephone || '',
      role: 'employe',
      actif: u.actif,
    }));
}

export function addMockEmployee(
  orgId: string,
  fallbackUsers: Utilisateur[],
  input: { nom: string; telephone: string }
): MockEmployee[] {
  const store = readStore();
  const list = getMockEmployees(orgId, fallbackUsers);
  const newEmployee: MockEmployee = {
    idUser: `mock-emp-${Date.now()}`,
    nom: input.nom.trim(),
    telephone: input.telephone.trim(),
    role: 'employe',
    actif: true,
  };
  const next = [...list, newEmployee];
  store.employeesByOrg[orgId] = next;
  writeStore(store);
  return next;
}

export function toggleMockEmployeeStatus(
  orgId: string,
  fallbackUsers: Utilisateur[],
  employeeId: string
): MockEmployee[] {
  const store = readStore();
  const list = getMockEmployees(orgId, fallbackUsers);
  const next = list.map((emp) =>
    emp.idUser === employeeId ? { ...emp, actif: !emp.actif } : emp
  );
  store.employeesByOrg[orgId] = next;
  writeStore(store);
  return next;
}

/**
 * Simulated password change: validates input and intentionally stores NO password.
 */
export async function simulatePasswordChange(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: true } | { ok: false; errorKey: 'errorRequired' | 'errorShort' | 'errorMismatch' }> {
  await new Promise((resolve) => window.setTimeout(resolve, 350));
  if (!input.currentPassword.trim() || !input.newPassword.trim() || !input.confirmPassword.trim()) {
    return { ok: false, errorKey: 'errorRequired' };
  }
  if (input.newPassword.length < 8) {
    return { ok: false, errorKey: 'errorShort' };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, errorKey: 'errorMismatch' };
  }
  return { ok: true };
}

export function getMockSubscriptionRequests(orgId: string): MockSubscriptionRequest[] {
  const store = readStore();
  return store.subscriptionRequestsByOrg[orgId] ?? [];
}

export function saveMockSubscriptionRequest(
  orgId: string,
  input: Omit<MockSubscriptionRequest, 'reference' | 'createdAt'>
): MockSubscriptionRequest {
  const store = readStore();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const record: MockSubscriptionRequest = {
    ...input,
    reference: `OPT-${suffix}`,
    createdAt: new Date().toISOString(),
  };
  const current = store.subscriptionRequestsByOrg[orgId] ?? [];
  store.subscriptionRequestsByOrg[orgId] = [record, ...current].slice(0, 10);
  writeStore(store);
  return record;
}
