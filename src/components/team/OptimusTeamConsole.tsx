import { useState, type FormEvent } from 'react';
import {
  Building2,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Plus,
  RotateCcw,
  ScrollText,
  X,
} from 'lucide-react';
import type { LicenceEtat, TeamDashboardData } from '../../types/optimus';
import {
  logoutTeamAdmin,
  ROBOT_HEAD_URL,
  teamCreateOrganisation,
  teamRecordPayment,
  teamResetDemo,
  teamSetPatronCredentials,
  teamUpdateLicence,
} from '../../lib/api';
import { formatDateOnly, formatDateTime, formatMoney, labelLicenceEtat } from '../../lib/format';

type TeamTab = 'overview' | 'organisations' | 'payments' | 'audit';

interface OptimusTeamConsoleProps {
  token: string;
  initialData: TeamDashboardData;
  onLoggedOut: () => void;
  onBackToShowcase: () => void;
}

export function OptimusTeamConsole({
  token,
  initialData,
  onLoggedOut,
  onBackToShowcase,
}: OptimusTeamConsoleProps) {
  const [data, setData] = useState<TeamDashboardData>(initialData);
  const [activeTab, setActiveTab] = useState<TeamTab>('overview');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [auditOrgFilter, setAuditOrgFilter] = useState('all');

  // Create Organisation Modal
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [orgNom, setOrgNom] = useState('');
  const [orgType, setOrgType] = useState('Alimentation générale');
  const [orgDevise, setOrgDevise] = useState('CDF');
  const [patronNom, setPatronNom] = useState('');
  const [patronTel, setPatronTel] = useState('');

  // Record Payment Modal
  const [showNewPay, setShowNewPay] = useState(false);
  const [payOrgId, setPayOrgId] = useState(data.organisations[0]?.organisation.idOrg ?? '');
  const [payAmount, setPayAmount] = useState('41.99');
  const [payPeriode, setPayPeriode] = useState('Pro · 12 mois');
  const [payRef, setPayRef] = useState('');
  const [payActivateMax, setPayActivateMax] = useState(false);

  // Patron Credentials Modal
  const [credOrg, setCredOrg] = useState<{ idOrg: string; orgNom: string; patronNom: string } | null>(
    null
  );
  const [credEmail, setCredEmail] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function notify(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((c) => (c?.message === message ? null : c));
    }, 4500);
  }

  async function handleLogout() {
    try {
      await logoutTeamAdmin(token);
    } catch {
      // Ignore network error on logout
    }
    onLoggedOut();
  }

  async function handleLicenceUpdate(
    idOrg: string,
    payload: { etat?: LicenceEtat; optionMax?: boolean; quotaMaxLimite?: number }
  ) {
    try {
      const next = await teamUpdateLicence(token, idOrg, payload);
      setData(next);
      notify('success', 'Licence mise à jour avec traçabilité audit.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erreur mise à jour licence.');
    }
  }

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await teamCreateOrganisation(token, {
        nom: orgNom,
        type: orgType,
        devise: orgDevise,
        patronNom,
        patronTelephone: patronTel,
      });
      setData(next);
      setShowNewOrg(false);
      setOrgNom('');
      setPatronNom('');
      setPatronTel('');
      notify('success', `Commerce « ${orgNom} » créé avec essai gratuit de 14 jours.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await teamRecordPayment(token, {
        idOrg: payOrgId,
        montantUsd: Number(payAmount),
        periode: payPeriode,
        reference: payRef,
        activerMax: payActivateMax,
        activerLicence: true,
      });
      setData(next);
      setShowNewPay(false);
      setPayRef('');
      setPayActivateMax(false);
      notify('success', 'Paiement validé et licence activée pour 1 an.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Validation impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetDemo() {
    try {
      const next = await teamResetDemo(token);
      setData(next);
      notify('success', 'Données métier réinitialisées (compte CAEX conservé).');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Réinitialisation impossible.');
    }
  }

  async function handleSavePatronCreds(e: FormEvent) {
    e.preventDefault();
    if (!credOrg) return;
    if (credPassword.length < 8) {
      notify('error', 'Le mot de passe patron doit contenir au moins 8 caractères.');
      return;
    }
    setSubmitting(true);
    try {
      const next = await teamSetPatronCredentials(token, credOrg.idOrg, {
        email: credEmail.trim() || undefined,
        password: credPassword,
      });
      setData(next);
      setCredOrg(null);
      setCredEmail('');
      setCredPassword('');
      notify('success', `Identifiants patron enregistrés pour ${credOrg.orgNom}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Mise à jour impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredAudit =
    auditOrgFilter === 'all'
      ? data.audit
      : data.audit.filter((a) => a.idOrg === auditOrgFilter);

  return (
    <div className="min-h-screen bg-[#070B2E] text-white">
      {/* Dedicated CAEX Dark Navy Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#020638]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-3.5">
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#28C6FF]/40 bg-white/10">
              <img
                src={ROBOT_HEAD_URL}
                alt="Console Équipe Optimus"
                referrerPolicy="no-referrer"
                className="h-full w-full origin-[50%_28%] scale-[1.38] object-cover object-top"
              />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              Optimus CAEX
            </span>
          </div>

          <nav aria-label="Console Équipe Optimus" className="hidden md:flex items-center gap-1">
            {(
              [
                { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
                { id: 'organisations', label: 'Commerces & licences', icon: Building2 },
                { id: 'payments', label: 'Paiements', icon: CreditCard },
                { id: 'audit', label: 'Journal global', icon: ScrollText },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0040CC] text-white'
                      : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackToShowcase}
              className="hidden sm:inline text-xs font-medium text-white/70 hover:text-[#28C6FF] whitespace-nowrap cursor-pointer"
            >
              Vitrine
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>
        </div>

        {/* Mobile nav strip */}
        <div className="flex overflow-x-auto border-t border-white/10 px-4 py-2 gap-1.5 md:hidden">
          {(
            [
              { id: 'overview', label: 'Vue d’ensemble' },
              { id: 'organisations', label: 'Licences' },
              { id: 'payments', label: 'Paiements' },
              { id: 'audit', label: 'Audit' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeTab === tab.id ? 'bg-[#0040CC] text-white' : 'text-white/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-md rounded-xl border px-4 py-3 text-xs font-medium shadow-xl ${
            toast.type === 'success'
              ? 'border-[#28C6FF]/40 bg-[#020638] text-[#28C6FF]'
              : 'border-[#F59E0B]/50 bg-[#451A03] text-[#FDE68A]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Session identity line */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#28C6FF]">
              Console interne · {data.admin.nom} · {data.admin.email}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {activeTab === 'overview' && 'Supervision plateforme'}
              {activeTab === 'organisations' && 'Commerces & licences'}
              {activeTab === 'payments' && 'Paiements d’abonnement'}
              {activeTab === 'audit' && 'Journal d’audit global'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPayOrgId(data.organisations[0]?.organisation.idOrg ?? '');
                setShowNewPay(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#28C6FF]/40 bg-[#020638] px-3.5 py-2 text-xs font-semibold text-[#28C6FF] hover:bg-[#0040CC]/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Valider paiement
            </button>
            <button
              type="button"
              onClick={() => setShowNewOrg(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#28C6FF] px-3.5 py-2 text-xs font-semibold text-[#000073] hover:bg-[#5AD3FF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Nouveau commerce
            </button>
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="grid divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#020638] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="p-6">
                <div className="text-xs text-white/60">Commerces hébergés</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums text-white">
                  {data.kpis.totalOrganisations}
                </div>
                <div className="mt-1 text-xs text-white/60 tabular-nums">
                  {data.kpis.licencesActives} actif{data.kpis.licencesActives > 1 ? 's' : ''} ·{' '}
                  {data.kpis.licencesEssai} essai
                </div>
              </div>

              <div className="p-6">
                <div className="text-xs text-white/60">Revenus validés</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#28C6FF]">
                  {formatMoney(data.kpis.revenusValidesUsd, 'USD')}
                </div>
                <div className="mt-1 text-xs text-white/60 tabular-nums">
                  {data.paiements.length} paiement{data.paiements.length > 1 ? 's' : ''} annuel
                  {data.paiements.length > 1 ? 's' : ''}
                </div>
              </div>

              <div className="p-6">
                <div className="text-xs text-white/60">Requêtes Assistant Optimus</div>
                <div className="mt-2 font-display text-3xl font-bold tabular-nums text-white">
                  {data.kpis.requetesMaxMois}
                </div>
                <div className="mt-1 text-xs text-white/60 tabular-nums">
                  {data.kpis.optionsMaxActives} commerce{data.kpis.optionsMaxActives > 1 ? 's' : ''}{' '}
                  avec option Max
                </div>
              </div>

              <div className="p-6">
                <div className="text-xs text-white/60">Licences lecture seule</div>
                <div
                  className={`mt-2 font-display text-3xl font-bold tabular-nums ${
                    data.kpis.licencesLectureSeule > 0 ? 'text-[#F59E0B]' : 'text-white'
                  }`}
                >
                  {data.kpis.licencesLectureSeule}
                </div>
                <div className="mt-1 text-xs text-white/60">Expirées ou annulées</div>
              </div>
            </div>

            {/* Quick summary table of organizations */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#020638]">
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
                <h2 className="font-display text-base font-semibold text-white">
                  Aperçu des organisations
                </h2>
                <button
                  type="button"
                  onClick={() => void handleResetDemo()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white/65 hover:text-[#28C6FF] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser démo
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-white/55">
                      <th className="px-6 py-3 font-medium">Commerce</th>
                      <th className="px-4 py-3 font-medium">Licence</th>
                      <th className="px-4 py-3 font-medium">Échéance</th>
                      <th className="px-4 py-3 text-right font-medium">Produits</th>
                      <th className="px-4 py-3 text-right font-medium">Ventes</th>
                      <th className="px-4 py-3 text-right font-medium">Quota Max</th>
                      <th className="px-6 py-3 text-right font-medium">Revenu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {data.organisations.map((row) => (
                      <tr key={row.organisation.idOrg} className="hover:bg-white/[0.03]">
                        <td className="px-6 py-3.5">
                          <div className="font-semibold text-white">{row.organisation.nom}</div>
                          <div className="text-[11px] text-white/55">
                            {row.organisation.type} · {row.nbUtilisateurs} utilisateur
                            {row.nbUtilisateurs > 1 ? 's' : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`font-medium ${
                              row.licence.etat === 'active'
                                ? 'text-[#28C6FF]'
                                : row.licence.etat === 'essai'
                                  ? 'text-white/85'
                                  : 'text-[#F59E0B]'
                            }`}
                          >
                            {labelLicenceEtat(row.licence.etat)}
                            {row.licence.optionMax ? ' · ProMax' : ' · Pro'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-white/75">
                          {formatDateOnly(row.licence.echeance)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-white/80">
                          {row.nbProduits}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-white/80">
                          {row.nbVentes}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-white/80">
                          {row.licence.optionMax
                            ? `${row.licence.quotaMaxUtilise}/${row.licence.quotaMaxLimite}`
                            : '—'}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-semibold tabular-nums text-white">
                          {formatMoney(row.revenuAbonnementUsd, 'USD')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ORGANISATIONS & LICENCES TAB */}
        {activeTab === 'organisations' && (
          <div className="space-y-5">
            {data.organisations.map((row) => (
              <div
                key={row.organisation.idOrg}
                className="rounded-2xl border border-white/10 bg-[#020638] p-6"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-center">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      {row.organisation.nom}
                    </h2>
                    <p className="mt-0.5 text-xs text-white/60">
                      {row.organisation.type} · Devise {row.organisation.devise} · Échéance{' '}
                      <span className="font-mono">{formatDateOnly(row.licence.echeance)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(['essai', 'active', 'expiree', 'annulee'] as LicenceEtat[]).map((etat) => (
                      <button
                        key={etat}
                        type="button"
                        onClick={() =>
                          void handleLicenceUpdate(row.organisation.idOrg, { etat })
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          row.licence.etat === etat
                            ? 'border-[#28C6FF] bg-[#28C6FF] text-[#000073]'
                            : 'border-white/15 bg-[#070B2E] text-white/75 hover:border-white/35 hover:text-white'
                        }`}
                      >
                        {labelLicenceEtat(etat)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-white/70 tabular-nums">
                    <span>{row.nbProduits} produits</span>
                    <span aria-hidden="true">·</span>
                    <span>{row.nbVentes} ventes</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Quota Max : {row.licence.quotaMaxUtilise} / {row.licence.quotaMaxLimite}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        row.patronPasswordConfigured
                          ? 'font-medium text-[#28C6FF]'
                          : 'font-medium text-[#F59E0B]'
                      }
                    >
                      Patron {row.patronNom} :{' '}
                      {row.patronPasswordConfigured
                        ? `accès configuré${row.patronEmail ? ` (${row.patronEmail})` : ''}`
                        : 'mot de passe non défini'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCredOrg({
                          idOrg: row.organisation.idOrg,
                          orgNom: row.organisation.nom,
                          patronNom: row.patronNom,
                        });
                        setCredEmail(row.patronEmail ?? '');
                        setCredPassword('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#28C6FF] hover:text-[#28C6FF] cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Identifiants patron
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void handleLicenceUpdate(row.organisation.idOrg, {
                          optionMax: !row.licence.optionMax,
                        })
                      }
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                        row.licence.optionMax
                          ? 'bg-[#0040CC] text-white border border-[#28C6FF]/40'
                          : 'border border-white/20 bg-transparent text-white/75 hover:text-white'
                      }`}
                    >
                      {row.licence.optionMax ? 'Désactiver Option Max' : 'Activer Option Max'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPayOrgId(row.organisation.idOrg);
                        setShowNewPay(true);
                      }}
                      className="rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#28C6FF] hover:text-[#28C6FF] cursor-pointer"
                    >
                      Enregistrer paiement
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* PAYMENTS TAB */}
        {activeTab === 'payments' && (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#020638]">
            <div className="border-b border-white/10 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-white">
                Historique des abonnements validés ({data.paiements.length})
              </h2>
            </div>

            {data.paiements.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-white/60">
                Aucun paiement d’abonnement enregistré.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-white/55">
                      <th className="px-6 py-3 font-medium">Référence</th>
                      <th className="px-4 py-3 font-medium">Commerce</th>
                      <th className="px-4 py-3 font-medium">Formule</th>
                      <th className="px-4 py-3 font-medium">Période</th>
                      <th className="px-6 py-3 text-right font-medium">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {data.paiements.map((p) => (
                      <tr key={p.idPaiement} className="hover:bg-white/[0.03]">
                        <td className="px-6 py-3.5 font-mono text-[#28C6FF]">{p.reference}</td>
                        <td className="px-4 py-3.5 font-semibold text-white">{p.orgNom}</td>
                        <td className="px-4 py-3.5 text-white/80">{p.periode}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-white/65">
                          {formatDateOnly(p.debut)} → {formatDateOnly(p.fin)}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-semibold tabular-nums text-white">
                          {formatMoney(p.montantUsd, 'USD')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* GLOBAL AUDIT TAB */}
        {activeTab === 'audit' && (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#020638]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-white">
                Traçabilité inter-organisations ({filteredAudit.length})
              </h2>

              <select
                aria-label="Filtrer par organisation"
                value={auditOrgFilter}
                onChange={(e) => setAuditOrgFilter(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#070B2E] px-3 py-1.5 text-xs text-white"
              >
                <option value="all">Tous les commerces</option>
                {data.organisations.map((o) => (
                  <option key={o.organisation.idOrg} value={o.organisation.idOrg}>
                    {o.organisation.nom}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-white/55">
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Commerce</th>
                    <th className="px-4 py-3 font-medium">Auteur</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                    <th className="px-6 py-3 font-medium">Détail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredAudit.map((a) => (
                    <tr key={a.idAudit} className="hover:bg-white/[0.03]">
                      <td className="px-6 py-3 tabular-nums text-white/60">
                        {formatDateTime(a.dateAction)}
                      </td>
                      <td className="px-4 py-3 text-white/80">{a.orgNom}</td>
                      <td className="px-4 py-3 text-white">{a.userNom}</td>
                      <td className="px-4 py-3 text-[#28C6FF]">{a.action}</td>
                      <td className="px-6 py-3 text-white/75">{a.nouveau}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* New Organisation Modal */}
      {showNewOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#0040CC] bg-[#020638] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold">Nouveau commerce</h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowNewOrg(false)}
                className="rounded-lg p-1 text-white/65 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrg} className="mt-4 space-y-4">
              <label className="block text-xs font-medium text-white/85">
                Nom du commerce
                <input
                  type="text"
                  required
                  value={orgNom}
                  onChange={(e) => setOrgNom(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-white/85">
                  Type d’activité
                  <input
                    type="text"
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block text-xs font-medium text-white/85">
                  Devise
                  <select
                    value={orgDevise}
                    onChange={(e) => setOrgDevise(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                  >
                    <option value="CDF">CDF (Franc congolais)</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs font-medium text-white/85">
                Nom du patron
                <input
                  type="text"
                  required
                  value={patronNom}
                  onChange={(e) => setPatronNom(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs font-medium text-white/85">
                Téléphone patron
                <input
                  type="text"
                  value={patronTel}
                  onChange={(e) => setPatronTel(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrg(false)}
                  className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white/80 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#28C6FF] px-4 py-2 text-xs font-semibold text-[#000073] cursor-pointer"
                >
                  Créer (essai 14 j)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Subscription Payment Modal */}
      {showNewPay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#0040CC] bg-[#020638] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold">Valider un paiement</h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowNewPay(false)}
                className="rounded-lg p-1 text-white/65 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="mt-4 space-y-4">
              <label className="block text-xs font-medium text-white/85">
                Commerce
                <select
                  value={payOrgId}
                  onChange={(e) => setPayOrgId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                >
                  {data.organisations.map((o) => (
                    <option key={o.organisation.idOrg} value={o.organisation.idOrg}>
                      {o.organisation.nom}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-white/85">
                  Montant (USD)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 font-mono text-sm text-white"
                  />
                </label>
                <label className="block text-xs font-medium text-white/85">
                  Formule
                  <select
                    value={payPeriode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPayPeriode(val);
                      const priceMap: Record<string, { amount: string; max: boolean }> = {
                        'Pro · 1 mois': { amount: '5.49', max: false },
                        'Pro · 3 mois': { amount: '13.49', max: false },
                        'Pro · 6 mois': { amount: '24.49', max: false },
                        'Pro · 12 mois': { amount: '41.99', max: false },
                        'ProMax · 1 mois': { amount: '8.99', max: true },
                        'ProMax · 3 mois': { amount: '23.49', max: true },
                        'ProMax · 6 mois': { amount: '41.49', max: true },
                        'ProMax · 12 mois': { amount: '71.99', max: true },
                      };
                      if (val === 'Mise à niveau Pro → ProMax (prorata)') {
                        const selected = data.organisations.find(
                          (o) => o.organisation.idOrg === payOrgId
                        );
                        const msLeft = selected
                          ? Math.max(0, new Date(selected.licence.echeance).getTime() - Date.now())
                          : 0;
                        const monthsLeft = Math.max(1, Math.min(12, Math.ceil(msLeft / (30.4375 * 86400000))));
                        setPayAmount((monthsLeft * 2.5).toFixed(2));
                        setPayActivateMax(true);
                      } else if (priceMap[val]) {
                        setPayAmount(priceMap[val].amount);
                        setPayActivateMax(priceMap[val].max);
                      }
                    }}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                  >
                    <option value="Pro · 1 mois">Pro · 1 mois (5,49 $)</option>
                    <option value="Pro · 3 mois">Pro · 3 mois (13,49 $)</option>
                    <option value="Pro · 6 mois">Pro · 6 mois (24,49 $)</option>
                    <option value="Pro · 12 mois">Pro · 12 mois (41,99 $)</option>
                    <option value="ProMax · 1 mois">ProMax · 1 mois (8,99 $)</option>
                    <option value="ProMax · 3 mois">ProMax · 3 mois (23,49 $)</option>
                    <option value="ProMax · 6 mois">ProMax · 6 mois (41,49 $)</option>
                    <option value="ProMax · 12 mois">ProMax · 12 mois (71,99 $)</option>
                    <option value="Mise à niveau Pro → ProMax (prorata)">
                      Mise à niveau Pro annuel → ProMax (2,50 $/mois restant)
                    </option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-medium text-white/85">
                Référence Mobile Money / Virement
                <input
                  type="text"
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Ex. MM-2026-09152"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 font-mono text-sm text-white"
                />
              </label>

              <label className="flex items-center gap-2.5 text-xs text-white/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={payActivateMax}
                  onChange={(e) => setPayActivateMax(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#28C6FF]"
                />
                Activer aussi l’option Assistant Optimus
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewPay(false)}
                  className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white/80 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#28C6FF] px-4 py-2 text-xs font-semibold text-[#000073] cursor-pointer"
                >
                  Valider & activer 1 an
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Patron Credentials Modal */}
      {credOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#0040CC] bg-[#020638] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold">Identifiants patron</h2>
                <p className="text-xs text-white/60">
                  {credOrg.orgNom} · {credOrg.patronNom}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setCredOrg(null)}
                className="rounded-lg p-1 text-white/65 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSavePatronCreds} className="mt-4 space-y-4">
              <label className="block text-xs font-medium text-white/85">
                E-mail de connexion
                <input
                  type="email"
                  value={credEmail}
                  onChange={(e) => setCredEmail(e.target.value)}
                  placeholder="patron@commerce.cd"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs font-medium text-white/85">
                Nouveau mot de passe (min. 8 caractères)
                <input
                  type="password"
                  required
                  minLength={8}
                  value={credPassword}
                  onChange={(e) => setCredPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#070B2E] px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCredOrg(null)}
                  className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white/80 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#28C6FF] px-4 py-2 text-xs font-semibold text-[#000073] cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
