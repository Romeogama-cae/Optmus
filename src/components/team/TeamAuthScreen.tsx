import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import type { TeamDashboardData, TeamStatus } from '../../types/optimus';
import {
  fetchTeamStatus,
  loginTeamAdmin,
  ROBOT_HEAD_URL,
  setupTeamAdmin,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface TeamAuthScreenProps {
  onAuthenticated: (token: string, dashboard: TeamDashboardData) => void;
  onBackToShowcase: () => void;
}

const AUTH_BG_URL = '/src/assets/images/auth_warehouse_person_1797988866062.jpg';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/30 bg-white/5 px-4 py-3 pr-11 text-sm text-white placeholder:text-white/55 transition-colors focus:border-[#28C6FF] focus:bg-white/10 focus:outline-none';

export function TeamAuthScreen({ onAuthenticated, onBackToShowcase }: TeamAuthScreenProps) {
  const { t } = useI18n();
  const [status, setStatus] = useState<TeamStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchTeamStatus()
      .then((res) => {
        if (!cancelled) {
          setStatus(res);
          if (res.adminEmail) setEmail(res.adminEmail);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Impossible de joindre le serveur.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSetup(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await setupTeamAdmin({ nom, email, password });
      onAuthenticated(res.token, res.dashboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Configuration impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await loginTeamAdmin({
        email: status?.envManaged ? undefined : email,
        password,
      });
      onAuthenticated(res.token, res.dashboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion refusée.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#02082A] text-white">
      {/* Full-bleed smiling African warehouse backdrop */}
      <img
        src={AUTH_BG_URL}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-[66%_20%]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#030B2E]/75 via-[#030B2E]/48 to-[#030B2E]/28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#030B2E]/55 via-transparent to-[#030B2E]/35"
      />

      {/* Full-viewport light frosted glass surface */}
      <div className="relative z-10 flex min-h-screen w-full flex-1 flex-col bg-[#030B2E]/18 backdrop-blur-[3px]">
        <header className="flex w-full items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-b-full">
              <img
                src={ROBOT_HEAD_URL}
                alt="Logo Optimus"
                referrerPolicy="no-referrer"
                className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
              />
            </span>
            <span className="font-display text-sm font-semibold text-white/90">
              Optimus · CAEX
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToShowcase}
            aria-label={t.nav.backHome}
            title={t.nav.backHome}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </header>

        <main className="flex w-full flex-1 flex-col justify-center px-6 py-6 sm:px-10 sm:py-10">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {loadingStatus
                  ? 'Optimus · CAEX'
                  : status && !status.configured
                    ? t.auth.teamSetupTitle
                    : t.auth.teamLoginTitle}
              </h1>
              <p className="mt-2 text-sm text-white/75">{t.auth.loginSubtitle}</p>
            </div>

            {loadingStatus ? (
              <div className="space-y-4">
                <div className="h-12 animate-pulse rounded-xl bg-white/10" />
                <div className="h-12 animate-pulse rounded-xl bg-white/10" />
              </div>
            ) : status && !status.configured ? (
              <form onSubmit={handleSetup} className="space-y-4">
                <label className="block">
                  <span className="sr-only">{t.auth.fullName}</span>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      placeholder={t.auth.fullName}
                      className={INPUT_CLASS}
                    />
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="sr-only">{t.auth.email}</span>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.email}
                      className={INPUT_CLASS}
                    />
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="sr-only">{t.auth.password} (8+)</span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={`${t.auth.password} (8+)`}
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/75 transition-colors hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                <label className="block">
                  <span className="sr-only">Confirmer le mot de passe</span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirmer le mot de passe"
                      className={INPUT_CLASS}
                    />
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                    />
                  </div>
                </label>

                {error && (
                  <div className="rounded-xl border border-[#F59E0B]/45 bg-[#78350F]/45 px-4 py-3 text-xs text-[#FDE68A] backdrop-blur-sm">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full rounded-xl bg-gradient-to-r from-[#1D5BFF] via-[#0F7BFF] to-[#28C6FF] py-3.5 text-sm font-bold text-white shadow-[0_14px_32px_-8px_rgba(40,198,255,0.55)] transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? t.auth.checking : 'Créer et ouvrir la console CAEX'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                {!status?.envManaged && (
                  <label className="block">
                    <span className="sr-only">{t.auth.email}</span>
                    <div className="relative">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.auth.email}
                        className={INPUT_CLASS}
                      />
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                      />
                    </div>
                  </label>
                )}

                <label className="block">
                  <span className="sr-only">
                    {status?.envManaged ? 'Code d’accès serveur' : t.auth.password}
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={status?.envManaged ? 'Code d’accès serveur' : t.auth.password}
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/75 transition-colors hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                {error && (
                  <div className="rounded-xl border border-[#F59E0B]/45 bg-[#78350F]/45 px-4 py-3 text-xs text-[#FDE68A] backdrop-blur-sm">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full rounded-xl bg-gradient-to-r from-[#1D5BFF] via-[#0F7BFF] to-[#28C6FF] py-3.5 text-sm font-bold text-white shadow-[0_14px_32px_-8px_rgba(40,198,255,0.55)] transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? t.auth.checking : t.auth.signIn}
                </button>
              </form>
            )}
          </div>
        </main>

        <footer className="px-6 pb-6 pt-2 text-center">
          <p className="text-[11px] text-white/55">
            Les commerçants (Patron & Employé) accèdent à leur propre boutique depuis « Découvrir
            Optimus ».
          </p>
        </footer>
      </div>
    </div>
  );
}
