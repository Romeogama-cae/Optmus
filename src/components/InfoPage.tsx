import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  FileText,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import { ROBOT_HEAD_URL } from '../lib/api';
import { FooterLanguageBar, useI18n } from '../lib/i18n';

export type InfoPageType = 'terms' | 'trust' | 'help';

interface InfoPageProps {
  activePage: InfoPageType;
  onSelectPage: (page: InfoPageType) => void;
  onBackToShowcase: () => void;
}

const CAEX_LOGO_URL = '/assets/aistudio/BackgroundEraser_20261210_231806584_8d5aef4c.png';

const PAGE_META: Record<
  InfoPageType,
  {
    title: string;
    subtitle: string;
    updatedAt: string;
    icon: typeof FileText;
    heroBg: string;
    heroAlt: string;
    heroPosition: string;
  }
> = {
  terms: {
    title: 'Conditions générales',
    subtitle: 'Cadre d’utilisation du logiciel Optimus, produit de CAEX.',
    updatedAt: 'Dernière mise à jour : décembre 2026',
    icon: FileText,
    heroBg: '/src/assets/images/info_hero_terms_1797879367007.jpg',
    heroAlt: 'Bureau de direction avec documents contractuels et stylo bleu',
    heroPosition: 'object-center',
  },
  trust: {
    title: 'Politique de confidentialité',
    subtitle: 'Protection, confidentialité et sécurité des données de votre commerce.',
    updatedAt: 'Dernière mise à jour : décembre 2026',
    icon: ShieldCheck,
    heroBg: '/src/assets/images/info_hero_privacy_1797879367417.jpg',
    heroAlt: 'Salle de serveurs sécurisée avec panneaux en verre fumé',
    heroPosition: 'object-center',
  },
  help: {
    title: 'Aide et assistance',
    subtitle: 'Réponses claires et accompagnement pour votre équipe.',
    updatedAt: 'Support Optimus · Produit de CAEX',
    icon: HelpCircle,
    heroBg: '/assets/aistudio/BackgroundEraser_20261217_201212764_1187e4ba.png',
    heroAlt: 'Conseillère d’assistance Optimus portant un casque et un polo CAEX',
    heroPosition: 'object-right-bottom',
  },
};

const TERMS_SECTIONS = [
  {
    num: '01',
    title: 'Objet du service',
    body: 'Optimus est une plateforme de gestion commerciale éditée par CAEX. Elle permet aux commerces d’enregistrer leurs articles, entrées et sorties de stock, ventes, suivis et rapports selon la formule souscrite.',
  },
  {
    num: '02',
    title: 'Formules et abonnements',
    body: 'Les abonnements sont facturés en dollars américains ($). Pro (toutes les fonctions de base pour gérer un commerce) : 1 mois = 5,49 $, 3 mois = 13,49 $, 6 mois = 24,49 $, 12 mois = 41,99 $ (soit ~3,50 $ / mois, économie de 24 $). ProMax (Pro + assistant Optimus) : 1 mois = 8,99 $, 3 mois = 23,49 $, 6 mois = 41,49 $, 12 mois = 71,99 $ (soit ~6 $ / mois, économie de 36 $). L’essai gratuit de 14 jours inclut toutes les fonctions Pro et un quota limité de questions à l’assistant Optimus. En cas de mise à niveau d’un abonnement Pro annuel vers ProMax, la facturation est calculée au prorata de 2,50 $ par mois restant jusqu’à l’échéance. Les opérations commerciales internes (prix, ventes, marges) sont enregistrées en franc congolais (FC).',
  },
  {
    num: '03',
    title: 'Comptes et responsabilités',
    body: 'Chaque organisation dispose d’un accès Patron principal et, sur les offres Pro et Max, de comptes Employés aux droits restreints. Le patron est responsable de la confidentialité des identifiants attribués à son équipe et de la désactivation des comptes inutilisés.',
  },
  {
    num: '04',
    title: 'Disponibilité et connexion',
    body: 'Optimus fonctionne en ligne afin de garantir la cohérence du journal de mouvements entre les utilisateurs et d’éviter toute vente à découvert ou double enregistrement.',
  },
  {
    num: '05',
    title: 'Expiration et conservation des données',
    body: 'À l’expiration ou à l’annulation d’une licence Pro ou Max, l’espace passe en mode lecture seule : aucune donnée n’est supprimée et les historiques restent exportables en CSV par le patron.',
  },
  {
    num: '06',
    title: 'Évolution des conditions',
    body: 'CAEX peut mettre à jour les présentes conditions pour refléter l’évolution du produit ou de la réglementation. Toute modification majeure est communiquée aux administrateurs de commerce concernés.',
  },
];

const TRUST_SECTIONS = [
  {
    num: '01',
    title: 'Isolation stricte par commerce',
    body: 'Chaque commerce dispose d’un espace cloisonné côté serveur. Aucune organisation ne peut consulter, modifier ou exporter les produits, ventes, clients ou historiques d’une autre organisation.',
  },
  {
    num: '02',
    title: 'Séparation des droits Patron et Employé',
    body: 'Les prix d’achat, les marges, le bénéfice estimé, les exports CSV, la gestion d’équipe et l’abonnement sont réservés au patron. Les employés ne voient que les quantités, prix de vente et opérations autorisées pour leur poste.',
  },
  {
    num: '03',
    title: 'Protection des accès',
    body: 'Les mots de passe ne sont jamais stockés en clair : ils sont protégés par hachage cryptographique salé côté serveur. Les sessions actives sont vérifiées à chaque requête par jeton d’authentification.',
  },
  {
    num: '04',
    title: 'Intégrité du journal des mouvements',
    body: 'Les quantités de stock ne sont pas écrasées silencieusement. Chaque entrée, vente, perte, correction ou inventaire laisse une trace horodatée indiquant l’auteur, la quantité et le motif.',
  },
  {
    num: '05',
    title: 'Respect de vos données commerciales',
    body: 'Vos chiffres vous appartiennent. CAEX ne vend ni ne partage vos données commerciales avec des tiers à des fins publicitaires. L’assistant Optimus, lorsqu’il est actif, s’appuie exclusivement sur les données réelles de votre boutique.',
  },
];

const HELP_FAQS = [
  {
    q: 'Que comprend l’essai gratuit de 14 jours ?',
    a: 'L’essai gratuit de 14 jours donne accès à toutes les fonctions Pro (gestion du stock, ventes comptant et à crédit, dettes clients, inventaires, comptes employés et exports CSV) ainsi qu’à un quota limité de questions à l’assistant Optimus (quota configurable par CAEX).',
  },
  {
    q: 'Comment enregistrer une entrée ou une sortie de stock ?',
    a: 'Dans l’onglet « Produits & stock », utilisez « Ajouter des marchandises » pour créer un article ou réapprovisionner un produit existant (entrée). Utilisez « Corriger » pour déclarer une perte, casse ou ajustement avec motif, et l’onglet « Ventes » pour les sorties liées aux ventes.',
  },
  {
    q: 'Comment passer à Pro, ProMax ou effectuer une mise à niveau ?',
    a: 'Pro est proposé à 5,49 $ (1 mois), 13,49 $ (3 mois), 24,49 $ (6 mois) ou 41,99 $ (12 mois). ProMax (Pro + assistant Optimus) est proposé à 8,99 $ (1 mois), 23,49 $ (3 mois), 41,49 $ (6 mois) ou 71,99 $ (12 mois). Pour passer d’un abonnement Pro annuel à ProMax, la mise à niveau est facturée au prorata de 2,50 $ par mois restant jusqu’à l’échéance.',
  },
  {
    q: 'Pourquoi une connexion Internet est-elle requise ?',
    a: 'La connexion garantit que chaque vente, entrée de stock ou remboursement est vérifié côté serveur en temps réel. Cela empêche les erreurs de stock négatif et assure la synchronisation immédiate entre le patron et ses employés.',
  },
  {
    q: 'Que faire en cas d’oubli de mot de passe ?',
    a: 'Un employé peut demander à son patron de réinitialiser son accès. Pour un compte Patron, contactez directement l’équipe d’assistance Optimus (CAEX) en précisant le nom de votre commerce et votre adresse e-mail enregistrée.',
  },
];

export function InfoPage({ activePage, onSelectPage, onBackToShowcase }: InfoPageProps) {
  const { t } = useI18n();
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [nom, setNom] = useState('');
  const [commerce, setCommerce] = useState('');
  const [email, setEmail] = useState('');
  const [sujetIdx, setSujetIdx] = useState<number>(0);
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const meta = PAGE_META[activePage];
  const HeaderIcon = meta.icon;
  const pageTitle =
    activePage === 'terms'
      ? t.info.termsTitle
      : activePage === 'trust'
        ? t.info.privacyTitle
        : t.info.helpTitle;
  const pageSubtitle =
    activePage === 'terms'
      ? t.info.termsSub
      : activePage === 'trust'
        ? t.info.privacySub
        : t.info.helpSub;
  const pageUpdated =
    activePage === 'terms'
      ? t.info.termsUpdated
      : activePage === 'trust'
        ? t.info.privacyUpdated
        : t.info.helpUpdated;
  const sujetOptions = t.info.subjectOptions;
  const activeSujet = sujetOptions[sujetIdx] ?? sujetOptions[0] ?? '';

  function handleSupportSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!nom.trim() || !message.trim()) {
      setFeedback({ type: 'err', text: 'Veuillez renseigner votre nom et décrire votre besoin.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ type: 'err', text: 'Veuillez saisir une adresse e-mail valide.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Merci ${nom.trim()}, votre demande « ${activeSujet} » a bien été enregistrée. L’équipe CAEX vous répondra à l’adresse ${cleanEmail}.`,
    });
    setNom('');
    setCommerce('');
    setEmail('');
    setMessage('');
  }

  const tabs: Array<{ id: InfoPageType; label: string }> = [
    { id: 'terms', label: t.footer.terms },
    { id: 'trust', label: t.footer.privacy },
    { id: 'help', label: t.footer.help },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9FC] text-[#0B122E]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E6ECF5] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onBackToShowcase}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full">
              <img
                src={ROBOT_HEAD_URL}
                alt="Tête du robot Optimus"
                referrerPolicy="no-referrer"
                className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
              />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#07113A] sm:text-xl">
              Optimus
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToShowcase}
            aria-label={t.nav.backHome}
            title={t.nav.backHome}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] text-[#1E293B] transition-colors hover:border-[#1D5BFF] hover:text-[#1D5BFF] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Full-bleed Contextual Hero Banner */}
      <section
        className={`relative w-full overflow-hidden px-4 py-14 text-white sm:px-6 sm:py-20 ${
          activePage === 'help'
            ? 'bg-gradient-to-br from-[#030B2E] via-[#071A5C] to-[#0E3BB5] min-h-[300px] sm:min-h-[330px] flex items-center'
            : 'bg-[#040E38]'
        }`}
      >
        {activePage === 'help' ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_48%,rgba(56,189,248,0.32),transparent_50%)]"
            />
            <img
              src={meta.heroBg}
              alt={meta.heroAlt}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute top-0 right-[-2.5rem] h-[102%] w-auto max-w-none select-none object-contain object-right-top drop-shadow-[0_14px_30px_rgba(2,8,42,0.45)] sm:right-0 lg:right-[max(0rem,calc(50%-37rem))]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030B2E]/90 via-[#030B2E]/55 to-transparent sm:from-[#030B2E]/50 sm:via-[#030B2E]/14 sm:to-transparent md:from-[#030B2E]/28 md:via-transparent md:to-transparent"
            />
          </>
        ) : (
          <>
            <img
              src={meta.heroBg}
              alt={meta.heroAlt}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full object-cover ${meta.heroPosition}`}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#02082A]/92 via-[#041142]/70 to-[#02082A]/45"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#02082A]/60 via-transparent to-[#02082A]/25"
            />
          </>
        )}

        <div className="relative z-10 mx-auto w-full max-w-4xl">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
              <HeaderIcon className="h-5 w-5 text-white" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {pageTitle}
              </h1>
            </div>
          </div>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
            {pageSubtitle}
          </p>
          <p className="mt-3 text-xs font-medium text-[#7DD3FC]">{pageUpdated}</p>

          {/* Page switcher tabs */}
          <div className="mt-8 inline-flex flex-col gap-1.5 rounded-xl bg-[#02082A]/55 p-1.5 backdrop-blur-sm ring-1 ring-white/15">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {tabs
                .filter((tab) => tab.id !== 'help')
                .map((tab) => {
                  const active = tab.id === activePage;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectPage(tab.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-[#040E38]'
                          : 'text-white/90 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => onSelectPage('help')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activePage === 'help'
                    ? 'bg-white text-[#040E38]'
                    : 'text-white/90 hover:bg-white/15 hover:text-white'
                }`}
              >
                {t.footer.help}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        {activePage === 'terms' && (
          <div className="divide-y divide-[#DCE4F0] rounded-3xl border border-[#DCE4F0] bg-white px-6 sm:px-10">
            {TERMS_SECTIONS.map((s) => (
              <article key={s.num} className="py-7 sm:py-8">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs font-semibold text-[#1D5BFF] tabular-nums">
                    {s.num}.
                  </span>
                  <h2 className="font-display text-lg font-bold text-[#07113A] sm:text-xl">
                    {s.title}
                  </h2>
                </div>
                <p className="mt-3 pl-7 text-sm leading-relaxed text-[#334155] sm:text-[0.95rem]">
                  {s.body}
                </p>
              </article>
            ))}
          </div>
        )}

        {activePage === 'trust' && (
          <div className="divide-y divide-[#DCE4F0] rounded-3xl border border-[#DCE4F0] bg-white px-6 sm:px-10">
            {TRUST_SECTIONS.map((s) => (
              <article key={s.num} className="py-7 sm:py-8">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs font-semibold text-[#1D5BFF] tabular-nums">
                    {s.num}.
                  </span>
                  <h2 className="font-display text-lg font-bold text-[#07113A] sm:text-xl">
                    {s.title}
                  </h2>
                </div>
                <p className="mt-3 pl-7 text-sm leading-relaxed text-[#334155] sm:text-[0.95rem]">
                  {s.body}
                </p>
              </article>
            ))}
          </div>
        )}

        {activePage === 'help' && (
          <div className="space-y-10">
            {/* FAQ accordion */}
            <section>
              <h2 className="font-display text-2xl font-bold text-[#07113A]">
                {t.info.faqHeading}
              </h2>
              <div className="mt-5 divide-y divide-[#DCE4F0] overflow-hidden rounded-3xl border border-[#DCE4F0] bg-white">
                {HELP_FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#F7FAFF] cursor-pointer"
                      >
                        <span className="font-display text-base font-bold text-[#07113A]">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#1D5BFF] transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-6 pb-5 text-sm leading-relaxed text-[#334155]">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Support Request Form */}
            <section className="overflow-hidden rounded-3xl border border-[#DCE4F0] bg-white">
              <div className="bg-[#1D5BFF] px-6 py-5 text-white sm:px-8">
                <h2 className="font-display text-xl font-bold">
                  {t.info.supportHeading}
                </h2>
              </div>

              <form onSubmit={handleSupportSubmit} className="space-y-4 p-6 sm:p-8">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#07113A]">
                    {t.info.fullName}
                    <input
                      type="text"
                      required
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      placeholder={t.info.fullNamePh}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE4F0] bg-[#F7F9FC] px-3.5 py-2.5 text-sm text-[#0B122E] focus:border-[#1D5BFF] focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#07113A]">
                    {t.info.shopName}
                    <input
                      type="text"
                      value={commerce}
                      onChange={(e) => setCommerce(e.target.value)}
                      placeholder={t.info.shopNamePh}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE4F0] bg-[#F7F9FC] px-3.5 py-2.5 text-sm text-[#0B122E] focus:border-[#1D5BFF] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#07113A]">
                    {t.info.email}
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="vous@commerce.cd"
                      className="mt-1.5 w-full rounded-xl border border-[#DCE4F0] bg-[#F7F9FC] px-3.5 py-2.5 text-sm text-[#0B122E] focus:border-[#1D5BFF] focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#07113A]">
                    {t.info.subject}
                    <select
                      value={sujetIdx}
                      onChange={(e) => setSujetIdx(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE4F0] bg-[#F7F9FC] px-3.5 py-2.5 text-sm text-[#0B122E] focus:border-[#1D5BFF] focus:bg-white focus:outline-none"
                    >
                      {sujetOptions.map((opt, idx) => (
                        <option key={idx} value={idx}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs font-semibold text-[#07113A]">
                  {t.info.message}
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t.info.messagePh}
                    className="mt-1.5 w-full rounded-xl border border-[#DCE4F0] bg-[#F7F9FC] px-3.5 py-2.5 text-sm text-[#0B122E] focus:border-[#1D5BFF] focus:bg-white focus:outline-none"
                  />
                </label>

                {feedback && (
                  <p
                    role="status"
                    className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                      feedback.type === 'ok'
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  className="rounded-xl bg-[#040E38] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D5BFF] cursor-pointer"
                >
                  {t.info.send}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>

      {/* Matching Brand Footer */}
      <footer className="bg-[#020624] text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-10 sm:flex-row">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden">
              <img
                src={CAEX_LOGO_URL}
                alt="Logo CAEX"
                referrerPolicy="no-referrer"
                className="h-full w-full origin-[50%_52%] scale-[1.42] object-contain"
              />
            </span>
            <span aria-hidden="true" className="h-5 w-px bg-white/20" />
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full">
                <img
                  src={ROBOT_HEAD_URL}
                  alt="Tête du robot Optimus"
                  referrerPolicy="no-referrer"
                  className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
                />
              </span>
              <div>
                <span className="block font-display text-base font-bold leading-none text-white">
                  Optimus
                </span>
                <span className="mt-1 block text-[11px] font-medium leading-none text-[#38BDF8]">
                  {t.footer.productOf}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2.5 text-xs text-white/70">
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {tabs
                .filter((tab) => tab.id !== 'help')
                .map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectPage(tab.id)}
                    className={`transition-colors hover:text-[#28C6FF] whitespace-nowrap cursor-pointer ${
                      tab.id === activePage ? 'font-semibold text-[#28C6FF]' : ''
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => onSelectPage('help')}
                className={`transition-colors hover:text-[#28C6FF] whitespace-nowrap cursor-pointer ${
                  activePage === 'help' ? 'font-semibold text-[#28C6FF]' : ''
                }`}
              >
                {t.footer.help}
              </button>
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
