import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Phone,
  Store,
  User,
} from 'lucide-react';
import type { UserRole, UserSessionInfo, WorkspaceBootstrap } from '../types/optimus';
import { loginUser, registerUser, ROBOT_HEAD_URL } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { PROFILE_LANG_OPTIONS, useProfileI18n, type ProfileLang } from '../i18n/profile';

interface UserAuthScreenProps {
  hintRole?: UserRole;
  initialMode?: 'login' | 'register';
  onAuthenticated: (
    token: string,
    user: UserSessionInfo,
    workspace: WorkspaceBootstrap
  ) => void;
  onBackToShowcase: () => void;
  onOpenTeamLogin: () => void;
}

const AUTH_BG_URL = '/src/assets/images/auth_warehouse_person_1797988866062.jpg';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/30 bg-white/5 px-4 py-3 pr-11 text-sm text-white placeholder:text-white/55 transition-colors focus:border-[#28C6FF] focus:bg-white/10 focus:outline-none';

export function UserAuthScreen({
  initialMode = 'login',
  onAuthenticated,
  onBackToShowcase,
  onOpenTeamLogin,
}: UserAuthScreenProps) {
  const { t } = useI18n();
  const { lang: profileLang, setProfileLang, tp } = useProfileI18n();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Login fields (pre-fill last email/phone only; never password)
  const [identifier, setIdentifier] = useState(() => {
    try {
      return window.localStorage.getItem('optimus_last_identifier') ?? '';
    } catch {
      return '';
    }
  });
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields (new isolated commerce)
  const [orgNom, setOrgNom] = useState('');
  const [orgType, setOrgType] = useState('Alimentation');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await loginUser({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      onAuthenticated(res.token, res.user, res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: FormEvent) {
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
      const res = await registerUser({
        orgNom: orgNom.trim(),
        orgType: orgType.trim() || 'Commerce général',
        nom: nom.trim(),
        email: email.trim(),
        telephone: telephone.trim(),
        password,
      });
      onAuthenticated(res.token, res.user, res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inscription impossible.');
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
        {/* Minimal floating top bar */}
        <header className="flex w-full items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <button
            type="button"
            onClick={onBackToShowcase}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-b-full">
              <img
                src={ROBOT_HEAD_URL}
                alt="Tête du robot Optimus"
                referrerPolicy="no-referrer"
                className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
              />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Optimus
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            <label className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="sr-only">{tp('language.selectorLabel')}</span>
              <select
                aria-label={tp('language.selectorLabel')}
                value={profileLang}
                onChange={(e) => setProfileLang(e.target.value as ProfileLang)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none [&>option]:text-[#0B122E] cursor-pointer"
              >
                {PROFILE_LANG_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {tp(`language.names.${opt.code}`)}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={onBackToShowcase}
              aria-label={t.nav.backHome}
              title={t.nav.backHome}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Full-screen centered glass form */}
        <main className="flex w-full flex-1 flex-col justify-center px-6 py-6 sm:px-10 sm:py-10">
          <div className={`mx-auto w-full ${mode === 'login' ? 'max-w-md' : 'max-w-lg'}`}>
            <div className="mb-8">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
              </h1>
              <p className="mt-2 text-sm text-white/75">
                {mode === 'login' ? t.auth.loginSubtitle : t.auth.registerSubtitle}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-[#FCA5A5]/45 bg-[#7F1D1D]/50 px-4 py-3 text-xs font-medium text-[#FEE2E2] backdrop-blur-sm"
              >
                {error}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <label className="block">
                  <span className="sr-only">{t.auth.email}</span>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={t.auth.email}
                      className={INPUT_CLASS}
                    />
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="sr-only">{t.auth.password}</span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={t.auth.password}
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

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full rounded-xl bg-gradient-to-r from-[#1D5BFF] via-[#0F7BFF] to-[#28C6FF] py-3.5 text-sm font-bold text-white shadow-[0_14px_32px_-8px_rgba(40,198,255,0.55)] transition-all hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? t.auth.checking : t.auth.signIn}
                </button>

                <p className="pt-2 text-center text-sm text-white/80">
                  {t.auth.noAccount}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="font-bold text-white underline-offset-4 hover:text-[#28C6FF] hover:underline cursor-pointer"
                  >
                    {t.auth.registerTab}
                  </button>
                </p>

                <p className="pt-2 text-center text-[11px] leading-relaxed text-white/55">
                  Pour un compte existant sans mot de passe défini, contactez votre patron ou
                  l’équipe Optimus (CAEX).
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="sr-only">{t.auth.shopName}</span>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={orgNom}
                        onChange={(e) => setOrgNom(e.target.value)}
                        placeholder={t.auth.shopName}
                        className={INPUT_CLASS}
                      />
                      <Store
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="sr-only">{t.auth.shopType}</span>
                    <div className="relative">
                      <select
                        value={orgType}
                        onChange={(e) => setOrgType(e.target.value)}
                        className={`${INPUT_CLASS} appearance-none [&>option]:text-[#0B122E] cursor-pointer`}
                      >
                        <option value="Alimentation">Alimentation</option>
                        <option value="Auto-moto & pièces détachées">Auto-moto & pièces détachées</option>
                        <option value="Bar, restaurant & débit de boissons">Bar, restaurant & débit de boissons</option>
                        <option value="Boissons & dépôt de brasserie">Boissons & dépôt de brasserie</option>
                        <option value="Boucherie & poissonnerie">Boucherie & poissonnerie</option>
                        <option value="Boulangerie & pâtisserie">Boulangerie & pâtisserie</option>
                        <option value="Boutique">Boutique</option>
                        <option value="Chaussures & maroquinerie">Chaussures & maroquinerie</option>
                        <option value="Commerce général">Commerce général</option>
                        <option value="Cosmétiques & parfumerie">Cosmétiques & parfumerie</option>
                        <option value="Droguerie & produits d’entretien">Droguerie & produits d’entretien</option>
                        <option value="Électroménager & mobilier">Électroménager & mobilier</option>
                        <option value="Électronique & informatique">Électronique & informatique</option>
                        <option value="Grossiste & demi-grossiste">Grossiste & demi-grossiste</option>
                        <option value="Librairie & papeterie">Librairie & papeterie</option>
                        <option value="Matériaux de construction">Matériaux de construction</option>
                        <option value="Optique & lunetterie">Optique & lunetterie</option>
                        <option value="Pharmacie">Pharmacie</option>
                        <option value="Prêt-à-porter & friperie">Prêt-à-porter & friperie</option>
                        <option value="Produits agricoles & intrants">Produits agricoles & intrants</option>
                        <option value="Produits surgelés & vivres frais">Produits surgelés & vivres frais</option>
                        <option value="Quincaillerie">Quincaillerie</option>
                        <option value="Salon de coiffure & beauté">Salon de coiffure & beauté</option>
                        <option value="Station-service & lubrifiants">Station-service & lubrifiants</option>
                        <option value="Supermarché & supérette">Supermarché & supérette</option>
                        <option value="Téléphonie & accessoires">Téléphonie & accessoires</option>
                        <option value="Tissus & mercerie">Tissus & mercerie</option>
                        <option value="Vétérinaire & provenderie">Vétérinaire & provenderie</option>
                        <option value="Autre activité avec stock">Autre activité avec stock</option>
                      </select>
                      <Building2
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                      />
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                    <span className="sr-only">{t.auth.phone}</span>
                    <div className="relative">
                      <input
                        type="tel"
                        value={telephone}
                        onChange={(e) => setTelephone(e.target.value)}
                        placeholder={t.auth.phone}
                        className={INPUT_CLASS}
                      />
                      <Phone
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                      />
                    </div>
                  </label>
                </div>

                <label className="block">
                  <span className="sr-only">{t.auth.email}</span>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      autoComplete="email"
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

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="sr-only">{t.auth.password} (8+)</span>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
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
                    <span className="sr-only">Confirmer</span>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirmer"
                        className={INPUT_CLASS}
                      />
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70"
                      />
                    </div>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full rounded-xl bg-gradient-to-r from-[#1D5BFF] via-[#0F7BFF] to-[#28C6FF] py-3.5 text-sm font-bold text-white shadow-[0_14px_32px_-8px_rgba(40,198,255,0.55)] transition-all hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? t.auth.checking : t.auth.createAccount}
                </button>

                <p className="pt-2 text-center text-sm text-white/80">
                  {t.auth.hasAccount}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="font-bold text-white underline-offset-4 hover:text-[#28C6FF] hover:underline cursor-pointer"
                  >
                    {t.auth.signIn}
                  </button>
                </p>
              </form>
            )}
          </div>
        </main>

        {/* Discrete full-width bottom bar */}
        <footer className="flex items-center justify-center px-6 pb-6 pt-2 text-center">
          <button
            type="button"
            onClick={onOpenTeamLogin}
            className="text-xs font-semibold text-white/80 transition-colors hover:text-[#28C6FF] cursor-pointer"
          >
            {t.auth.teamPrompt}
          </button>
        </footer>
      </div>
    </div>
  );
}
