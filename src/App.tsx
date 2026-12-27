import { useEffect, useState } from 'react';
import type {
  TeamDashboardData,
  UserRole,
  UserSessionInfo,
  WorkspaceBootstrap,
} from './types/optimus';
import type { WorkspaceTab } from './components/workspace/DashboardTab';
import { ShowcaseLanding } from './components/ShowcaseLanding';
import { UserAuthScreen } from './components/UserAuthScreen';
import { OptimusWorkspace } from './components/OptimusWorkspace';
import { TeamAuthScreen } from './components/team/TeamAuthScreen';
import { OptimusTeamConsole } from './components/team/OptimusTeamConsole';
import { InfoPage, type InfoPageType } from './components/InfoPage';
import { I18nProvider, useI18n } from './lib/i18n';
import {
  fetchCurrentUser,
  fetchWorkspace,
  ROBOT_HEAD_URL,
  startDemoPatronSession,
  UnauthorizedError,
} from './lib/api';

const USER_TOKEN_STORAGE_KEY = 'optimus_user_token';
const USER_LAST_ID_STORAGE_KEY = 'optimus_last_identifier';
const WORKSPACE_THEME_STORAGE_KEY = 'optimus_workspace_theme';
const MANUAL_LOGOUT_STORAGE_KEY = 'optimus_manual_logout';

function readManualLogout(): boolean {
  try {
    return window.localStorage.getItem(MANUAL_LOGOUT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeManualLogout(loggedOut: boolean): void {
  try {
    if (loggedOut) {
      window.localStorage.setItem(MANUAL_LOGOUT_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(MANUAL_LOGOUT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

function readStoredWorkspaceTheme(): 'light' | 'dark' {
  try {
    return window.localStorage.getItem(WORKSPACE_THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readStoredUserToken(): string {
  try {
    return window.localStorage.getItem(USER_TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeStoredUserToken(token: string): void {
  try {
    if (token) {
      window.localStorage.setItem(USER_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(USER_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

function saveLastIdentifier(identifier: string): void {
  try {
    const clean = identifier.trim();
    if (clean) {
      window.localStorage.setItem(USER_LAST_ID_STORAGE_KEY, clean);
    }
  } catch {
    // Ignore storage access errors
  }
}

type AppView = 'showcase' | 'auth' | 'workspace' | 'team' | 'info';

function AppContent() {
  const { t } = useI18n();
  const [view, setView] = useState<AppView>('showcase');
  const [pendingTab, setPendingTab] = useState<WorkspaceTab>('dashboard');
  const [authHintRole, setAuthHintRole] = useState<UserRole>('patron');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [infoPage, setInfoPage] = useState<InfoPageType>('terms');

  // Merchant session opaque token persisted to stay inside workspace until explicit logout
  const [userToken, setUserToken] = useState('');
  const [userSession, setUserSession] = useState<UserSessionInfo | null>(null);
  const [initialWorkspaceData, setInitialWorkspaceData] = useState<WorkspaceBootstrap | null>(null);
  const [restoringSession, setRestoringSession] = useState<boolean>(
    () => Boolean(readStoredUserToken()) || !readManualLogout()
  );

  // Team session Bearer token held strictly in React memory
  const [teamToken, setTeamToken] = useState('');
  const [teamData, setTeamData] = useState<TeamDashboardData | null>(null);

  useEffect(() => {
    const savedToken = readStoredUserToken();
    const manualLogout = readManualLogout();
    let cancelled = false;

    const enterDemoPatron = async () => {
      try {
        const res = await startDemoPatronSession();
        if (cancelled) return;
        writeStoredUserToken(res.token);
        setUserToken(res.token);
        setUserSession(res.user);
        setInitialWorkspaceData(res.workspace);
        setPendingTab('dashboard');
        setView('workspace');
      } catch {
        // Keep safe fallback on showcase if server is temporarily unreachable
      }
    };

    const bootstrapSession = async () => {
      if (savedToken) {
        try {
          const { user } = await fetchCurrentUser(savedToken);
          if (cancelled) return;
          const workspace = await fetchWorkspace({
            token: savedToken,
            simulateOffline: false,
          }).catch(() => null);
          if (cancelled) return;
          saveLastIdentifier(user.email || user.telephone || '');
          writeManualLogout(false);
          setUserToken(savedToken);
          setUserSession(user);
          setInitialWorkspaceData(workspace);
          setPendingTab('dashboard');
          setView('workspace');
          return;
        } catch (err) {
          if (cancelled) return;
          if (err instanceof UnauthorizedError) {
            writeStoredUserToken('');
            if (!manualLogout) {
              await enterDemoPatron();
            }
            return;
          }
          // Transient network error: preserve token so the user is not logged out
          return;
        }
      }

      if (!manualLogout) {
        await enterDemoPatron();
      }
    };

    void bootstrapSession().finally(() => {
      if (!cancelled) {
        setRestoringSession(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleDiscover(
    tab: WorkspaceTab = 'dashboard',
    role: UserRole = 'patron',
    mode: 'login' | 'register' = 'login'
  ) {
    if (userToken && userSession) {
      setPendingTab(tab);
      setView('workspace');
    } else {
      setPendingTab(tab);
      setAuthHintRole(role);
      setAuthInitialMode(mode);
      setView('auth');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleOpenTeam() {
    setView('team');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleOpenInfoPage(page: InfoPageType) {
    setInfoPage(page);
    setView('info');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleBackToShowcase() {
    setView('showcase');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleUserLoggedOut() {
    writeStoredUserToken('');
    writeManualLogout(true);
    setUserToken('');
    setUserSession(null);
    setInitialWorkspaceData(null);
    setPendingTab('dashboard');
    setView('showcase');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  if (restoringSession) {
    const isDark = readStoredWorkspaceTheme() === 'dark';
    return (
      <div
        className={`flex min-h-screen flex-col items-center justify-center px-6 transition-colors ${
          isDark ? 'bg-[#060B24] text-[#F1F5F9]' : 'bg-[#F4F7FC] text-[#070B2E]'
        }`}
      >
        <div className="flex flex-col items-center gap-4">
          <span className="inline-flex h-16 w-16 items-center justify-center overflow-hidden rounded-b-full">
            <img
              src={ROBOT_HEAD_URL}
              alt="Optimus"
              referrerPolicy="no-referrer"
              className="h-full w-full origin-[50%_28%] scale-[1.35] object-cover object-top"
            />
          </span>
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <span
              className={`h-4 w-4 animate-spin rounded-full border-2 border-t-transparent ${
                isDark ? 'border-[#38BDF8]' : 'border-[#0040CC]'
              }`}
              aria-hidden="true"
            />
            <span className={isDark ? 'text-[#94A3B8]' : 'text-[#52607A]'}>
              {t.workspace.openingWorkspace}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'team') {
    if (teamToken && teamData) {
      return (
        <OptimusTeamConsole
          token={teamToken}
          initialData={teamData}
          onLoggedOut={() => {
            setTeamToken('');
            setTeamData(null);
            setView('showcase');
          }}
          onBackToShowcase={handleBackToShowcase}
        />
      );
    }

    return (
      <TeamAuthScreen
        onAuthenticated={(token, dashboard) => {
          setTeamToken(token);
          setTeamData(dashboard);
        }}
        onBackToShowcase={handleBackToShowcase}
      />
    );
  }

  // Strict gate: workspace is rendered ONLY when authenticated with a valid server session
  if (view === 'workspace' && userToken && userSession) {
    return (
      <OptimusWorkspace
        token={userToken}
        user={userSession}
        initialData={initialWorkspaceData}
        initialTab={pendingTab}
        onLoggedOut={handleUserLoggedOut}
        onBackToShowcase={handleBackToShowcase}
      />
    );
  }

  if (view === 'auth' || (view === 'workspace' && (!userToken || !userSession))) {
    return (
      <UserAuthScreen
        hintRole={authHintRole}
        initialMode={authInitialMode}
        onAuthenticated={(token, user, workspace) => {
          writeStoredUserToken(token);
          writeManualLogout(false);
          saveLastIdentifier(user.email || user.telephone || '');
          setUserToken(token);
          setUserSession(user);
          setInitialWorkspaceData(workspace);
          setView('workspace');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onBackToShowcase={handleBackToShowcase}
        onOpenTeamLogin={handleOpenTeam}
      />
    );
  }

  if (view === 'info') {
    return (
      <InfoPage
        activePage={infoPage}
        onSelectPage={(page) => {
          setInfoPage(page);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onBackToShowcase={handleBackToShowcase}
      />
    );
  }

  return (
    <ShowcaseLanding
      isAuthenticated={Boolean(userToken && userSession)}
      authenticatedName={userSession?.nom}
      onDiscover={handleDiscover}
      onOpenTeamLogin={handleOpenTeam}
      onOpenInfoPage={handleOpenInfoPage}
    />
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}
