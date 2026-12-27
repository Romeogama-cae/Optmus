import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  ShoppingBag,
  ShoppingCart,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import type { UserSessionInfo, WorkspaceBootstrap } from '../types/optimus';
import {
  fetchWorkspace,
  logoutUser,
  ROBOT_HEAD_URL,
  UnauthorizedError,
  type ApiContext,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useProfileI18n } from '../i18n/profile';
import { DashboardTab, type WorkspaceTab } from './workspace/DashboardTab';
import { ProductsTab } from './workspace/ProductsTab';
import { SalesTab } from './workspace/SalesTab';
import { PurchasesTab } from './workspace/PurchasesTab';
import { DebtsTab } from './workspace/DebtsTab';
import { InventoryTab } from './workspace/InventoryTab';
import { AssistantTab } from './workspace/AssistantTab';
import { ProfileTab, type ProfileSection } from './workspace/ProfileTab';
import {
  getMockShopInfo,
  getMockUserProfile,
  PROFILE_UPDATED_EVENT,
} from '../api/profile';

interface OptimusWorkspaceProps {
  token: string;
  user: UserSessionInfo;
  initialData?: WorkspaceBootstrap | null;
  initialTab?: WorkspaceTab;
  onLoggedOut: () => void;
  onBackToShowcase: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof LayoutDashboard;
  patronOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'products', label: 'Marchandises', icon: Package },
  { id: 'sales', label: 'Ventes', icon: ShoppingCart },
  { id: 'purchases', label: 'Achats', icon: ShoppingBag, patronOnly: true },
  { id: 'debts', label: 'Dettes', icon: HandCoins },
  { id: 'inventory', label: 'Inventaire', icon: ClipboardList },
];

export function OptimusWorkspace({
  token,
  user,
  initialData = null,
  initialTab = 'dashboard',
  onLoggedOut,
  onBackToShowcase,
}: OptimusWorkspaceProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const role = user.role;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    role === 'employe' && (initialTab === 'purchases' || initialTab === 'assistant')
      ? 'dashboard'
      : initialTab
  );
  const [profileInitialSection, setProfileInitialSection] = useState<ProfileSection>('main');
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [data, setData] = useState<WorkspaceBootstrap | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('optimus_workspace_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('optimus_workspace_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const ctx: ApiContext = {
    token,
    simulateOffline: false,
  };

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logoutUser(token);
    } catch {
      // Ignore network errors during logout
    }
    onLoggedOut();
  }, [token, onLoggedOut]);

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true);
    const onOnline = () => setBrowserOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchWorkspace({ token, simulateOffline: false })
      .then((res) => {
        if (!cancelled) {
          setData(res);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof UnauthorizedError) {
          onLoggedOut();
          return;
        }
        setError(err instanceof Error ? err.message : 'Chargement impossible.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, onLoggedOut]);

  const isOffline = browserOffline;
  const isReadOnly =
    isOffline ||
    data?.licence.etat === 'expiree' ||
    data?.licence.etat === 'annulee';

  const [profileRev, setProfileRev] = useState(0);
  useEffect(() => {
    const onProfileUpdated = () => setProfileRev((v) => v + 1);
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
  }, []);

  const getNavLabel = (id: WorkspaceTab) => t.workspace[id];
  const activeNavLabel = getNavLabel(activeTab);
  const localProfile = getMockUserProfile(data?.currentUser.idUser ?? user.idUser, {
    nom: data?.currentUser.nom ?? user.nom,
    telephone: data?.currentUser.telephone ?? user.telephone ?? '',
  });
  const localShop = getMockShopInfo(
    data?.organisation.idOrg ?? user.idOrg,
    data?.organisation.nom ?? user.orgNom
  );
  // Keep reference to profileRev so React re-reads localStorage overrides cleanly on update
  void profileRev;
  const displayUserName = localProfile.nom;
  const displayShopName = localShop.nom;
  const userPhotoUrl = localProfile.photoDataUrl;
  const userInitials = displayUserName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'OP';
  const showFloatingAssistant = role === 'patron' && activeTab !== 'assistant';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#000073] text-white dark:bg-[#040822] dark:border-r dark:border-[#1E2E68]">
      {/* Brand header with robot avatar */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <button
          type="button"
          onClick={onBackToShowcase}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10">
            <img
              src={ROBOT_HEAD_URL}
              alt="Tête du robot Optimus"
              referrerPolicy="no-referrer"
              className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
            />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Optimus
          </span>
        </button>
        <button
          type="button"
          aria-label={tp('ws.closeNav')}
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-white/75 lg:hidden hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Authenticated session identity (strictly isolated server-side) */}
      <div className="border-b border-white/10 px-5 py-4">
        <div className="text-[11px] font-medium text-white/60">{tp('ws.connectedShop')}</div>
        <div className="mt-1 truncate text-sm font-semibold text-white">
          {displayShopName}
        </div>
      </div>

      {/* Navigation items */}
      <nav aria-label={tp('ws.navAria')} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.filter((item) => !item.patronOnly || role === 'patron').map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0040CC] text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#28C6FF]' : ''}`} />
              <span className="truncate">{getNavLabel(item.id)}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom user profile button (opens Profil for both Patron & Employé), back to showcase & logout */}
      <div className="border-t border-white/10 p-4 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            setProfileInitialSection('main');
            setActiveTab('profile');
            setSidebarOpen(false);
          }}
          aria-label={t.workspace.profile}
          title={t.workspace.profile}
          className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-[#0040CC] ring-1 ring-[#28C6FF]/50'
              : 'hover:bg-white/10'
          }`}
        >
          {userPhotoUrl ? (
            <img
              src={userPhotoUrl}
              alt={displayUserName}
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white/25"
            />
          ) : (
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ring-2 ring-white/25 ${
                role === 'patron' ? 'bg-[#FF8800]' : 'bg-[#0040CC]'
              }`}
            >
              {userInitials}
            </span>
          )}
          <div className="min-w-0 flex-1 text-xs text-white/75">
            <div className="truncate font-semibold text-white">{displayUserName}</div>
            <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#28C6FF] font-semibold">
              {data?.licence.etat === 'active' && (
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#22C55E]"
                  role="img"
                  aria-label="Active"
                  title="Active"
                />
              )}
              <span className="truncate">
                {role === 'patron' ? t.workspace.patronRole : t.workspace.employeRole}
              </span>
            </div>
          </div>
        </button>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onBackToShowcase}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/20 px-2.5 py-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t.workspace.home}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#DC2626] px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t.workspace.logout}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`flex min-h-screen w-full max-w-full overflow-x-clip bg-[#F4F7FC] text-[#070B2E] transition-colors duration-200 dark:bg-[#060B24] dark:text-[#F1F5F9] ${
        theme === 'dark' ? 'dark' : ''
      }`}
    >
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[85vw]">{sidebarContent}</div>
          <div
            className="flex-1 bg-[#020638]/60 dark:bg-black/75"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main viewport */}
      <div className="flex min-w-0 max-w-full flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#DCE4F0] bg-white/95 px-4 py-3.5 backdrop-blur-xs transition-colors duration-200 dark:border-[#22326B] dark:bg-[#0D163D]/95 sm:gap-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label={tp('ws.openNav')}
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-[#070B2E] hover:bg-[#F4F7FC] dark:text-[#F1F5F9] dark:hover:bg-[#132052] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm">
              <span className="font-semibold text-[#070B2E] dark:text-[#F1F5F9]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs shrink-0 sm:gap-3">
            {isOffline && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626] dark:text-[#F87171] whitespace-nowrap">
                <WifiOff className="h-3.5 w-3.5" />
                {tp('ws.offline')}
              </span>
            )}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? t.workspace.switchToLight : t.workspace.switchToDark}
              title={theme === 'dark' ? t.workspace.switchToLight : t.workspace.switchToDark}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] transition-colors hover:border-[#0040CC] hover:text-[#0040CC] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* System condition banners (ONLY when actually offline or expired licence) */}
        {isOffline && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FECACA] bg-[#FEF2F2] px-6 py-2.5 text-xs font-medium text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5]">
            <span>{tp('ws.offlineBanner')}</span>
          </div>
        )}

        {!isOffline && data && (data.licence.etat === 'expiree' || data.licence.etat === 'annulee') && (
          <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-6 py-2.5 text-xs font-medium text-[#92400E] dark:border-[#78350F] dark:bg-[#451A03]/70 dark:text-[#FDE68A]">
            {tp('ws.licenceBanner', {
              state:
                data.licence.etat === 'expiree'
                  ? tp('ws.licenceExpiredWord')
                  : tp('ws.licenceCancelledWord'),
            })}
          </div>
        )}

        {/* Toast feedback */}
        {toast && (
          <div
            role="status"
            className={`fixed right-5 z-50 max-w-md rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
              showFloatingAssistant ? 'bottom-22' : 'bottom-5'
            } ${
              toast.type === 'success'
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] dark:border-[#14532D] dark:bg-[#052E16]/80 dark:text-[#86EFAC]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5]'
            }`}
          >
            {toast.message}
          </div>
        )}

        {/* Tab content */}
        <main
          className={`${
            (activeTab === 'dashboard' ||
              activeTab === 'products' ||
              activeTab === 'sales' ||
              activeTab === 'purchases' ||
              activeTab === 'assistant') &&
            data
              ? `w-full min-w-0 flex-1${activeTab === 'assistant' ? ' flex flex-col' : ''}`
              : `mx-auto w-full min-w-0 ${
                  activeTab === 'inventory' ? 'max-w-[1440px]' : 'max-w-6xl'
                } flex-1 px-4 py-6 sm:px-6 sm:py-8`
          }`}
        >
          {loading && !data ? (
            <div className="space-y-4">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-[#DCE4F0]/60 dark:bg-[#132052]" />
              <div className="grid gap-4 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]"
                  />
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]" />
            </div>
          ) : error && !data ? (
            <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5]">
              {error}
            </div>
          ) : data ? (
            <>
              {activeTab === 'dashboard' && (
                <DashboardTab
                  data={data}
                  readOnly={isReadOnly}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'products' && (
                <ProductsTab
                  data={data}
                  ctx={ctx}
                  readOnly={isReadOnly}
                  onUpdated={setData}
                  onNotify={notify}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'sales' && (
                <SalesTab
                  data={data}
                  ctx={ctx}
                  readOnly={isReadOnly}
                  onUpdated={setData}
                  onNotify={notify}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'purchases' && role === 'patron' && (
                <PurchasesTab
                  data={data}
                  ctx={ctx}
                  readOnly={isReadOnly}
                  onUpdated={setData}
                  onNotify={notify}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'debts' && (
                <DebtsTab
                  data={data}
                  ctx={ctx}
                  readOnly={isReadOnly}
                  onUpdated={setData}
                  onNotify={notify}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'inventory' && (
                <InventoryTab
                  data={data}
                  ctx={ctx}
                  readOnly={isReadOnly}
                  onUpdated={setData}
                  onNotify={notify}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'assistant' && role === 'patron' && (
                <AssistantTab
                  data={data}
                  ctx={ctx}
                  onUpdated={setData}
                  onGoToSubscription={() => {
                    setProfileInitialSection('subscription');
                    setActiveTab('profile');
                  }}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'profile' && (
                <ProfileTab
                  data={data}
                  initialSection={profileInitialSection}
                  onNavigate={setActiveTab}
                  onLogout={() => void handleLogout()}
                  onNotify={notify}
                />
              )}
            </>
          ) : null}
        </main>

        {/* Assistant Optimus button rendered below page content so it never covers any button */}
        {showFloatingAssistant && (
          <div className="flex justify-end px-5 pb-5 pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('assistant');
                setSidebarOpen(false);
              }}
              aria-label="Ouvrir l’Assistant Optimus"
              title="Assistant Optimus"
              className="inline-flex h-16 w-16 items-center justify-center bg-transparent transition-transform hover:scale-105 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28C6FF] cursor-pointer"
            >
              <img
                src={ROBOT_HEAD_URL}
                alt="Assistant Optimus"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain drop-shadow-[0_8px_18px_rgba(0,1,112,0.28)]"
              />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
