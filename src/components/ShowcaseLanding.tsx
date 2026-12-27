import { useState, type FormEvent } from 'react';
import {
  BarChart3,
  BellRing,
  Check,
  ClipboardList,
  Clock,
  History,
  PackageCheck,
} from 'lucide-react';
import type { UserRole } from '../types/optimus';
import type { WorkspaceTab } from './workspace/DashboardTab';
import { HeroTechStream } from './HeroTechStream';
import type { InfoPageType } from './InfoPage';
import { ROBOT_HEAD_URL, ROBOT_MASCOT_URL } from '../lib/api';
import { FooterLanguageBar, useI18n } from '../lib/i18n';
import { PWAInstallButton } from './PWAInstallButton';

interface ShowcaseLandingProps {
  isAuthenticated?: boolean;
  authenticatedName?: string;
  onDiscover: (
    initialTab?: WorkspaceTab,
    initialRole?: UserRole,
    mode?: 'login' | 'register'
  ) => void;
  onOpenTeamLogin: () => void;
  onOpenInfoPage: (page: InfoPageType) => void;
}

interface FeatureShowcaseItem {
  num: string;
  title: string;
  desc: string;
  icon: typeof PackageCheck;
}

const FEATURE_LEDGER: FeatureShowcaseItem[] = [
  {
    num: '01',
    title: 'Suivi du stock en temps réel',
    desc: 'Chaque entrée (ajout de marchandises) et chaque sortie (vente, perte, casse) met automatiquement le stock à jour pour savoir à tout moment ce que vous avez vraiment.',
    icon: PackageCheck,
  },
  {
    num: '02',
    title: 'Alertes de réapprovisionnement',
    desc: 'Un seuil défini par produit vous signale quand il faut racheter afin d’éviter aussi bien les ruptures que les achats en trop.',
    icon: BellRing,
  },
  {
    num: '03',
    title: 'Traçabilité',
    desc: 'Chaque mouvement conserve la date, l’utilisateur, la quantité et le motif, ce qui permet de repérer les pertes et les vols et de disposer d’une preuve en cas de litige.',
    icon: History,
  },
  {
    num: '04',
    title: 'Inventaire et contrôle des écarts',
    desc: 'Comparez facilement le stock compté au stock enregistré pour repérer les différences et les corriger proprement avec un motif.',
    icon: ClipboardList,
  },
  {
    num: '05',
    title: 'Rapports et valorisation',
    desc: 'Consultez la valeur du stock, les produits les plus vendus, ceux qui dorment, vos marges et le résumé du jour pour décider quoi acheter et calculer votre vrai bénéfice.',
    icon: BarChart3,
  },
];

const BENEFIT_TILES = [
  {
    title: 'Gain de temps',
    desc: 'Enregistrez ventes et entrées de stock en quelques secondes.',
    icon: Clock,
    bg: 'bg-[#FFF1E6]',
    color: 'text-[#EA580C]',
  },
  {
    title: 'Multi-commerces',
    desc: 'Un seul serveur avec isolation stricte par organisation.',
    icon: BarChart3,
    bg: 'bg-[#EFF6FF]',
    color: 'text-[#2563EB]',
  },
];

function RobotHeadLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  return (
    <span className={`relative inline-flex ${dim} shrink-0 items-center justify-center overflow-hidden rounded-full`}>
      <img
        src={ROBOT_HEAD_URL}
        alt="Tête du robot Optimus"
        referrerPolicy="no-referrer"
        className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
      />
    </span>
  );
}

export function ShowcaseLanding({
  isAuthenticated = false,
  authenticatedName,
  onDiscover,
  onOpenTeamLogin,
  onOpenInfoPage,
}: ShowcaseLandingProps) {
  const { t } = useI18n();
  // Contact / newsletter form state
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [billingCycle, setBillingCycle] = useState<'1m' | '3m' | '6m' | '12m'>('12m');

  const planPrices = {
    '1m': {
      label: t.pricing.durations['1m'],
      pro: '5,49 $',
      proMax: '8,99 $',
      proSub: t.pricing.sub1m,
      proMaxSub: t.pricing.sub1m,
    },
    '3m': {
      label: t.pricing.durations['3m'],
      pro: '13,49 $',
      proMax: '23,49 $',
      proSub: t.pricing.sub3mPro,
      proMaxSub: t.pricing.sub3mProMax,
    },
    '6m': {
      label: t.pricing.durations['6m'],
      pro: '24,49 $',
      proMax: '41,49 $',
      proSub: t.pricing.sub6mPro,
      proMaxSub: t.pricing.sub6mProMax,
    },
    '12m': {
      label: t.pricing.durations['12m'],
      pro: '41,99 $',
      proMax: '71,99 $',
      proSub: t.pricing.sub12mPro,
      proMaxSub: t.pricing.sub12mProMax,
    },
  } as const;
  const activePrice = planPrices[billingCycle];

  const localizedFeatures = t.features.items.map((f, idx) => ({
    ...f,
    icon: FEATURE_LEDGER[idx]?.icon ?? PackageCheck,
  }));

  const localizedBenefits = [
    { ...BENEFIT_TILES[0], title: t.solutions.timeTitle, desc: t.solutions.timeDesc },
    { ...BENEFIT_TILES[1], title: t.solutions.multiTitle, desc: t.solutions.multiDesc },
  ];

  function handleNewsletter(e: FormEvent) {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setFormMsg({ type: 'err', text: t.newsletter.errEmail });
      return;
    }
    if (!consent) {
      setFormMsg({
        type: 'err',
        text: t.newsletter.errConsent,
      });
      return;
    }
    setFormMsg({
      type: 'ok',
      text: `${t.newsletter.okPrefix}${clean}${t.newsletter.okSuffix}`,
    });
    setEmail('');
    setConsent(false);
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0B122E]">
      {/* Clean White Header: ONLY robot head + "Optimus" on the left */}
      <header className="sticky top-0 z-40 border-b border-[#E6ECF5] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-8 sm:px-6">
          {/* Brand Zone: robot head + "Optimus" ONLY */}
          <a
            href="#accueil"
            className="flex items-center gap-2 whitespace-nowrap shrink-0 sm:gap-2.5"
          >
            <RobotHeadLogo size="md" />
            <span className="font-display text-lg font-bold tracking-tight text-[#07113A] sm:text-xl">
              Optimus
            </span>
          </a>

          {/* Center nav links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#334155]"
          >
            <a href="#accueil" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1D5BFF]">
              {t.nav.home}
            </a>
            <a href="#fonctionnalites" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1D5BFF]">
              {t.nav.features}
            </a>
            <a href="#solutions" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1D5BFF]">
              {t.nav.solutions}
            </a>
            <a href="#tarifs" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1D5BFF]">
              {t.nav.pricing}
            </a>
            <a href="#contact" className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1D5BFF]">
              {t.nav.contact}
            </a>
          </nav>

          {/* Right actions: always-visible auth buttons */}
          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={() => onDiscover('dashboard', 'patron', 'login')}
              className="inline-flex items-center rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-2 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#1D5BFF] hover:text-[#1D5BFF] whitespace-nowrap shrink-0 sm:px-3.5 cursor-pointer"
            >
              {isAuthenticated
                ? `${t.nav.mySpace}${authenticatedName ? ` (${authenticatedName.split(' ')[0]})` : ''}`
                : t.nav.login}
            </button>
            <button
              type="button"
              onClick={() =>
                onDiscover('dashboard', 'patron', isAuthenticated ? 'login' : 'register')
              }
              className="inline-flex items-center rounded-lg bg-[#1D5BFF] px-2 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F46D8] whitespace-nowrap shrink-0 sm:px-4 cursor-pointer"
            >
              {isAuthenticated ? t.nav.open : t.nav.register}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner with full-bleed 2-image technology background slideshow */}
      <section
        id="accueil"
        className="relative overflow-hidden bg-[#02082A] py-20 text-white sm:py-28 lg:min-h-[540px] lg:flex lg:items-center"
      >
        <HeroTechStream />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-6">
          <div className="max-w-xl animate-hero-fade-up">
            <h1 className="font-display text-[clamp(2.6rem,5vw,4.35rem)] font-bold leading-[1.05] tracking-tight text-white [text-wrap:balance]">
              {t.hero.line1}
              <br />
              <span className="text-[#3B82FF]">{t.hero.accent}</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/85 sm:text-lg">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onDiscover('dashboard', 'patron')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1D5BFF] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#3B73FF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.hero.cta}
              </button>
              <PWAInstallButton variant="hero" />
            </div>
          </div>
        </div>
      </section>

      {/* Full-width Features Section & Edge-to-Edge Optimus Banner */}
      <section id="fonctionnalites" className="w-full pt-16 sm:pt-20 lg:pt-24">
        <div className="flex flex-col justify-between gap-4 px-4 sm:px-8 md:flex-row md:items-end lg:px-12">
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-wide text-[#1D5BFF]">
              {t.features.kicker}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B122E] sm:text-4xl [text-wrap:balance]">
              {t.features.titleBefore}
              <span className="text-[#1D5BFF]">{t.features.titleAccent}</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#52607A]">
            {t.features.intro}
          </p>
        </div>

        {/* Full-width Edge-to-Edge Flagship Optimus Banner */}
        <div className="mt-10 w-full bg-gradient-to-br from-[#040E38] via-[#07195A] to-[#0D329E] px-4 py-12 text-white sm:px-8 sm:py-16 lg:px-12 lg:py-20">
          <div className="flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <span className="font-mono text-xs text-[#38BDF8] tabular-nums">
                {t.features.botKicker}
              </span>
              <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl [text-wrap:balance]">
                {t.features.botTitle}
              </h3>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                {t.features.botBody}
              </p>
            </div>

            <div className="flex w-full shrink-0 items-center justify-center md:w-auto">
              <img
                src={ROBOT_MASCOT_URL}
                alt="Mascotte Optimus"
                referrerPolicy="no-referrer"
                className="h-44 w-44 object-contain drop-shadow-[0_20px_40px_rgba(2,8,42,0.55)] sm:h-52 sm:w-52 lg:h-60 lg:w-60"
              />
            </div>
          </div>
        </div>

        {/* Full-width Architectural Broadsheet Rows (01 to 05) */}
        <div className="w-full divide-y divide-[#DCE4F0] border-b border-[#DCE4F0] bg-white">
          {localizedFeatures.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.num}
                className="group w-full px-4 py-9 transition-colors duration-150 hover:bg-[#F4F7FC] sm:px-8 sm:py-11 lg:px-12"
              >
                <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-10">
                  {/* Oversized editorial numeral */}
                  <div className="flex items-center justify-between lg:col-span-2 lg:block">
                    <span className="font-display text-4xl font-bold leading-none tracking-tight text-[#CBD5E1] tabular-nums transition-colors duration-150 group-hover:text-[#1D5BFF] sm:text-5xl lg:text-6xl">
                      {item.num}
                    </span>
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#1D5BFF] lg:hidden">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>

                  {/* Feature title */}
                  <div className="lg:col-span-4">
                    <h3 className="font-display text-2xl font-bold tracking-tight text-[#07113A] sm:text-[1.65rem] [text-wrap:balance]">
                      {item.title}
                    </h3>
                  </div>

                  {/* Description */}
                  <div className="lg:col-span-5">
                    <p className="text-sm leading-relaxed text-[#334155] sm:text-[0.95rem]">
                      {item.desc}
                    </p>
                  </div>

                  {/* Right desktop icon mark */}
                  <div className="hidden lg:col-span-1 lg:flex lg:justify-end">
                    <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#1D5BFF] transition-colors duration-150 group-hover:bg-[#1D5BFF] group-hover:text-white">
                      <Icon className="h-6 w-6" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full-width Highlight Banner with smiling merchant woman & storefront background */}
      <section
        id="solutions"
        className="relative mb-20 w-full overflow-hidden bg-[#040E38] py-16 sm:py-20 lg:py-24"
      >
        {/* Full-bleed background photograph */}
        <img
          src="/src/assets/images/solutions_merchant_woman_1797778630754.jpg"
          alt="Commerçante souriante devant sa boutique tenant son téléphone"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-[50%_22%]"
        />

        {/* Measured scrim preserving face visibility in center while ensuring crisp text contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#02082A]/90 via-[#041142]/40 to-[#02082A]/75"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#02082A]/60 via-transparent to-[#02082A]/25 lg:hidden"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-6">
          <div className="grid items-center gap-8 lg:min-h-[360px] lg:grid-cols-12">
            {/* Left highlight copy */}
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#38BDF8]">
                {t.solutions.kicker}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-[2.25rem] [text-wrap:balance]">
                {t.solutions.titleBefore}
                <span className="text-[#38BDF8]">Optimus</span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/90">
                {t.solutions.desc}
              </p>
              <button
                type="button"
                onClick={() => onDiscover('dashboard', 'patron')}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#1D5BFF] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3B73FF] cursor-pointer"
              >
                {t.solutions.cta}
              </button>
            </div>

            {/* Right 2x2 moderately translucent benefit cards (leaving center clear for subject) */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-5 lg:col-start-8">
              {localizedBenefits.map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.title}
                    className="rounded-2xl border border-white/40 bg-white/55 p-4 text-center shadow-[0_12px_30px_-14px_rgba(2,8,42,0.4)] backdrop-blur-md transition-colors hover:bg-white/65"
                  >
                    <div
                      className={`mx-auto inline-flex h-9 w-9 items-center justify-center rounded-xl ${b.bg} ${b.color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-2.5 font-display text-sm font-bold text-[#02082A]">
                      {b.title}
                    </h3>
                    <p className="mt-1 text-[11px] font-medium leading-relaxed text-[#0B122E]">
                      {b.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Full-width Roles Banners & 3 Subscription Plans */}
      <section id="tarifs" className="w-full pb-20">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <p className="text-xs font-semibold tracking-wide text-[#52607A]">
            {t.roles.kicker}
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B122E] sm:text-4xl">
            {t.roles.titleBefore}
            <span className="text-[#1D5BFF]">{t.roles.titleAccent}</span>
          </h2>
        </div>

        <div className="mt-10 grid w-full border-y border-[#DCE4F0] md:grid-cols-2">
          {/* Patron — full-width left half */}
          <div className="flex flex-col bg-white px-6 py-12 sm:px-12 lg:px-16 lg:py-16">
            <div className="flex h-full max-w-xl flex-col justify-between md:ml-auto md:w-full">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#0B122E] sm:text-3xl">
                  {t.roles.patronTitle}
                </h3>
                <p className="mt-2 text-sm text-[#52607A]">{t.roles.patronIntro}</p>
                <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-[#0B122E]">
                  {t.roles.patronBullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-[#1D5BFF]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => onDiscover('dashboard', 'patron', 'login')}
                  className="w-full rounded-lg bg-[#1D5BFF] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F46D8] sm:w-auto sm:px-8 cursor-pointer"
                >
                  {isAuthenticated ? t.roles.patronOpen : t.roles.patronLogin}
                </button>
              </div>
            </div>
          </div>

          {/* Employé — full-width right half */}
          <div className="flex flex-col bg-[#040D3A] px-6 py-12 text-white sm:px-12 lg:px-16 lg:py-16">
            <div className="flex h-full max-w-xl flex-col justify-between md:mr-auto md:w-full">
              <div>
                <h3 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  {t.roles.employeTitle}
                </h3>
                <p className="mt-2 text-sm text-white/75">{t.roles.employeIntro}</p>
                <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-white/90">
                  {t.roles.employeBullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-[#38BDF8]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => onDiscover('sales', 'employe', 'login')}
                  className="w-full rounded-lg border border-white/25 bg-white/10 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20 sm:w-auto sm:px-8 cursor-pointer"
                >
                  {isAuthenticated ? t.roles.employeOpen : t.roles.employeLogin}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Subscription Plans — adapted from reference layout */}
        <div className="mx-auto mt-20 max-w-5xl px-6">
          <div className="text-center">
            <h3 className="font-display text-3xl font-bold tracking-tight text-[#0B122E] sm:text-4xl">
              {t.pricing.title}
            </h3>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#52607A]">
              {t.pricing.subtitle}
            </p>

            {/* Duration switcher — updates prices dynamically */}
            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-1 rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-1">
              {(['1m', '3m', '6m', '12m'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBillingCycle(id)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    billingCycle === id
                      ? 'bg-[#1D5BFF] text-white'
                      : 'text-[#334155] hover:bg-white hover:text-[#0B122E]'
                  }`}
                >
                  {t.pricing.durations[id]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-10 grid items-stretch gap-6 md:grid-cols-3">
            {/* Essai gratuit (14 jours) — Left white card */}
            <div className="flex flex-col rounded-2xl border border-[#E6ECF5] bg-white p-7 shadow-[0_14px_38px_-20px_rgba(4,14,56,0.16)]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-semibold text-[#0B122E]">
                  {t.pricing.trialTitle}
                </h4>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-bold tracking-tight text-[#0B122E] tabular-nums">
                  0 $
                </span>
                <span className="text-xs font-medium text-[#52607A]">{t.pricing.per14Days}</span>
              </div>
              <p className="mt-1.5 min-h-[1rem] text-[11px] font-medium text-[#52607A]">
                {t.pricing.noCommit}
              </p>

              <button
                type="button"
                onClick={() => onDiscover('dashboard', 'patron', 'register')}
                className="mt-5 w-full rounded-lg bg-[#1D5BFF] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F46D8] cursor-pointer"
              >
                {t.pricing.trialCta}
              </button>

              <ul className="mt-6 space-y-3 text-xs font-medium text-[#334155]">
                {t.pricing.trialBullets.map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#0B122E]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Pro — Center dark focal card */}
            <div className="flex flex-col rounded-2xl border border-white/10 bg-[#040E38] p-7 text-white shadow-[0_24px_56px_-22px_rgba(4,14,56,0.5)]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-semibold text-white">
                  {t.pricing.proTitle}
                </h4>
                <span className="rounded-md border border-white/25 px-2 py-0.5 text-[10px] font-medium text-white/90">
                  {t.pricing.popular}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-bold tracking-tight text-white tabular-nums">
                  {activePrice.pro}
                </span>
                <span className="text-xs font-medium text-white/75">/ {activePrice.label}</span>
              </div>
              <p className="mt-1.5 min-h-[1rem] text-[11px] font-medium text-[#7DD3FC] tabular-nums">
                {activePrice.proSub}
              </p>

              <button
                type="button"
                onClick={() => onDiscover('dashboard', 'patron', 'register')}
                className="mt-5 w-full rounded-lg bg-[#1D5BFF] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3B73FF] cursor-pointer"
              >
                {t.pricing.proCta}
              </button>

              <ul className="mt-6 space-y-3 text-xs font-medium text-white/90">
                {t.pricing.proBullets.map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-white" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* ProMax — Right white card */}
            <div className="flex flex-col rounded-2xl border border-[#E6ECF5] bg-white p-7 shadow-[0_14px_38px_-20px_rgba(4,14,56,0.16)]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-semibold text-[#0B122E]">
                  {t.pricing.proMaxTitle}
                </h4>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-bold tracking-tight text-[#0B122E] tabular-nums">
                  {activePrice.proMax}
                </span>
                <span className="text-xs font-medium text-[#52607A]">/ {activePrice.label}</span>
              </div>
              <p className="mt-1.5 min-h-[1rem] text-[11px] font-medium text-[#1D5BFF] tabular-nums">
                {activePrice.proMaxSub}
              </p>

              <button
                type="button"
                onClick={() => onDiscover('dashboard', 'patron', 'register')}
                className="mt-5 w-full rounded-lg bg-[#1D5BFF] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F46D8] cursor-pointer"
              >
                {t.pricing.proMaxCta}
              </button>

              <ul className="mt-6 space-y-3 text-xs font-medium text-[#334155]">
                {t.pricing.proMaxBullets.map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#0B122E]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-[#52607A]">
            <strong className="font-semibold text-[#0B122E]">{t.pricing.prorataLead}</strong>{' '}
            {t.pricing.prorataBody}{' '}
            <strong className="font-semibold text-[#0B122E]">{t.pricing.prorataAmount}</strong>{' '}
            {t.pricing.prorataTail}
          </p>
        </div>
      </section>

      {/* Full-width Dark Navy Newsletter Banner */}
      <section
        id="contact"
        className="w-full bg-gradient-to-r from-[#030A30] via-[#06144C] to-[#0A206B] text-white"
      >
        <div className="mx-auto max-w-6xl px-6 py-12 lg:py-14">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl font-bold leading-snug text-white">
                {t.newsletter.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-white/75">
                {t.newsletter.subtitle}
              </p>
            </div>

            <form onSubmit={handleNewsletter} className="lg:col-span-7">
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.newsletter.placeholder}
                  className="flex-1 rounded-lg bg-white px-4 py-3 text-sm text-[#0B122E] placeholder:text-[#64748B] focus:outline-2 focus:outline-[#28C6FF]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D5BFF] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#3B73FF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.newsletter.cta}
                </button>
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-white/75 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#28C6FF]"
                />
                <span>{t.newsletter.consent}</span>
              </label>
              {formMsg && (
                <p
                  className={`mt-2.5 text-xs font-medium ${
                    formMsg.type === 'ok' ? 'text-[#28C6FF]' : 'text-[#FDE68A]'
                  }`}
                >
                  {formMsg.text}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* Deep Navy Footer matching the reference */}
      <footer className="bg-[#020624] text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden">
                <img
                  src="/assets/aistudio/BackgroundEraser_20261210_231806584_8d5aef4c.png"
                  alt="Logo CAEX"
                  referrerPolicy="no-referrer"
                  className="h-full w-full origin-[50%_52%] scale-[1.42] object-contain"
                />
              </span>
              <span aria-hidden="true" className="h-6 w-px bg-white/20" />
              <div className="flex items-center gap-2.5">
                <RobotHeadLogo size="sm" />
                <div>
                  <span className="block font-display text-lg font-bold leading-none text-white">
                    Optimus
                  </span>
                  <span className="mt-1 block text-[11px] font-medium leading-none text-[#38BDF8]">
                    {t.footer.productOf}
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-white/65">
              {t.footer.desc}
            </p>
          </div>

          <div>
            <div className="text-xs font-semibold text-white">{t.footer.colProduct}</div>
            <ul className="mt-3 space-y-2 text-xs text-white/60">
              <li>
                <a href="#fonctionnalites" className="hover:text-[#28C6FF]">
                  {t.footer.linkFeatures}
                </a>
              </li>
              <li>
                <a href="#tarifs" className="hover:text-[#28C6FF]">
                  {t.footer.linkPricing}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onDiscover('assistant', 'patron')}
                  className="hover:text-[#28C6FF] cursor-pointer"
                >
                  {t.footer.linkAssistant}
                </button>
              </li>
            </ul>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <div className="text-center text-xs font-semibold text-white">{t.footer.colInfo}</div>
            <div className="mt-3 flex flex-col items-center gap-2.5 text-xs text-white/60">
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('terms')}
                  className="hover:text-[#28C6FF] whitespace-nowrap cursor-pointer"
                >
                  {t.footer.terms}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('trust')}
                  className="hover:text-[#28C6FF] whitespace-nowrap cursor-pointer"
                >
                  {t.footer.privacy}
                </button>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('help')}
                  className="hover:text-[#28C6FF] whitespace-nowrap cursor-pointer"
                >
                  {t.footer.help}
                </button>
              </div>
            </div>
          </div>
        </div>

        <FooterLanguageBar />

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-center px-6 py-5 text-center text-[11px] text-white/55">
            <span>{t.footer.copyright}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
