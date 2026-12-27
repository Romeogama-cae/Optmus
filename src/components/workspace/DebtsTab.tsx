import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Plus, Trash2, X } from 'lucide-react';
import type { DetteStatut, DetteView, WorkspaceBootstrap } from '../../types/optimus';
import { createDebt, recordRepayment, type ApiContext } from '../../lib/api';
import { formatDateOnly, formatMoney, labelDetteStatut, labelPaymentMode } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useProfileI18n } from '../../i18n/profile';
import type { WorkspaceTab } from './DashboardTab';

interface DebtsTabProps {
  data: WorkspaceBootstrap;
  ctx: ApiContext;
  readOnly: boolean;
  onUpdated: (next: WorkspaceBootstrap) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

interface DraftDebtArticle {
  key: string;
  codeProduit: string;
  nom: string;
  quantite: string;
  prixUnitaire: string;
}

function makeDraftArticle(seed: number): DraftDebtArticle {
  return {
    key: `art-${Date.now()}-${seed}`,
    codeProduit: '',
    nom: '',
    quantite: '1',
    prixUnitaire: '',
  };
}

function computeLineTotal(item: DraftDebtArticle): number {
  const qty = Number(item.quantite);
  const price = Number(item.prixUnitaire);
  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) return 0;
  return Math.round(qty * price * 100) / 100;
}

function defaultDueDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

function statusClass(statut: DetteStatut): string {
  switch (statut) {
    case 'en_retard':
      return 'text-[#DC2626] dark:text-[#F87171]';
    case 'partielle':
      return 'text-[#0040CC] dark:text-[#38BDF8]';
    case 'ouverte':
      return 'text-[#FF8800]';
    case 'soldee':
      return 'text-[#16A34A] dark:text-[#4ADE80]';
  }
}

function statusIcon(statut: DetteStatut) {
  switch (statut) {
    case 'en_retard':
      return <AlertTriangle className="h-5 w-5" strokeWidth={2.2} />;
    case 'partielle':
      return <Clock className="h-5 w-5" strokeWidth={2.2} />;
    case 'ouverte':
      return <Clock className="h-5 w-5" strokeWidth={2.2} />;
    case 'soldee':
      return <CheckCircle2 className="h-5 w-5" strokeWidth={2.2} />;
  }
}

export function DebtsTab({ data, ctx, readOnly, onUpdated, onNotify, onNavigate }: DebtsTabProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const currency = data.organisation.devise;
  const [filter, setFilter] = useState<'all' | 'active' | 'en_retard' | 'soldee'>('all');

  // Create debt modal
  const [showCreate, setShowCreate] = useState(false);
  const [idClient, setIdClient] = useState('');
  const [newNom, setNewNom] = useState('');
  const [newTel, setNewTel] = useState('');
  const [dateLimite, setDateLimite] = useState(defaultDueDate());
  const [articles, setArticles] = useState<DraftDebtArticle[]>(() => [makeDraftArticle(0)]);
  const [submitting, setSubmitting] = useState(false);

  const selectedClient = useMemo(
    () => (idClient ? data.clients.find((c) => c.idClient === idClient) ?? null : null),
    [idClient, data.clients]
  );

  const sortedProducts = useMemo(
    () =>
      [...data.produits].sort((a, b) =>
        a.codeProduit.localeCompare(b.codeProduit, 'fr', { numeric: true, sensitivity: 'base' })
      ),
    [data.produits]
  );

  const productsByCode = useMemo(
    () => new Map(sortedProducts.map((p) => [p.codeProduit.trim().toUpperCase(), p])),
    [sortedProducts]
  );

  const articlesTotal = useMemo(
    () => articles.reduce((sum, item) => sum + computeLineTotal(item), 0),
    [articles]
  );

  // Sum requested quantity per matched product code to catch over-stock across multiple rows
  const requestedQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of articles) {
      const matched = productsByCode.get(item.codeProduit.trim().toUpperCase());
      const qty = Number(item.quantite);
      if (matched && Number.isFinite(qty) && qty > 0) {
        map.set(matched.idProduit, (map.get(matched.idProduit) ?? 0) + qty);
      }
    }
    return map;
  }, [articles, productsByCode]);

  const hasOverStock = useMemo(() => {
    for (const [idProduit, reqQty] of requestedQtyByProductId.entries()) {
      const prod = data.produits.find((p) => p.idProduit === idProduit);
      if (prod && reqQty > prod.stock) return true;
    }
    return false;
  }, [requestedQtyByProductId, data.produits]);

  function updateArticleCode(key: string, nextCode: string) {
    const normalized = nextCode.trim().toUpperCase();
    const matched = normalized ? productsByCode.get(normalized) : undefined;
    setArticles((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (matched) {
          return {
            ...row,
            codeProduit: nextCode,
            nom: matched.nom,
            prixUnitaire: String(matched.prixVente),
          };
        }
        return { ...row, codeProduit: nextCode };
      })
    );
  }

  function updateArticleField(
    key: string,
    field: 'nom' | 'quantite' | 'prixUnitaire',
    value: string
  ) {
    setArticles((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
  }

  function addArticleRow() {
    setArticles((prev) => [...prev, makeDraftArticle(prev.length)]);
  }

  function removeArticleRow(key: string) {
    setArticles((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));
  }

  // Repayment modal
  const [payingDebt, setPayingDebt] = useState<DetteView | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'especes' | 'mobile_money' | 'virement'>('mobile_money');

  const filtered = useMemo(() => {
    return data.dettes.filter((d) => {
      if (filter === 'active') return d.reste > 0 && !d.enRetard;
      if (filter === 'en_retard') return d.enRetard;
      if (filter === 'soldee') return d.statut === 'soldee';
      return true;
    });
  }, [data.dettes, filter]);

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    const payloadArticles = articles
      .filter((a) => a.codeProduit.trim() || a.nom.trim() || Number(a.prixUnitaire) > 0)
      .map((a) => ({
        codeProduit: a.codeProduit.trim().toUpperCase(),
        nom: a.nom.trim(),
        quantite: Number(a.quantite),
        prixUnitaire: Number(a.prixUnitaire),
        montantTotal: computeLineTotal(a),
      }));

    if (payloadArticles.length === 0) {
      onNotify('error', 'Veuillez renseigner au moins une marchandise.');
      return;
    }

    if (hasOverStock) {
      onNotify('error', 'Stock insuffisant pour au moins une marchandise sélectionnée.');
      return;
    }

    setSubmitting(true);
    try {
      const next = await createDebt(ctx, {
        idClient: idClient || undefined,
        nouveauClientNom: idClient ? undefined : newNom,
        nouveauClientTelephone: idClient ? undefined : newTel,
        montantInitial: articlesTotal,
        dateLimite,
        articles: payloadArticles,
      });
      onUpdated(next);
      onNotify('success', 'Dette enregistrée avec succès. Stock mis à jour.');
      setShowCreate(false);
      setIdClient('');
      setNewNom('');
      setNewTel('');
      setDateLimite(defaultDueDate());
      setArticles([makeDraftArticle(0)]);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRepaySubmit(e: FormEvent) {
    e.preventDefault();
    if (!payingDebt) return;
    setSubmitting(true);
    try {
      const next = await recordRepayment(ctx, payingDebt.idDette, {
        montant: Number(payAmount),
        mode: payMode,
      });
      onUpdated(next);
      onNotify('success', `Remboursement enregistré pour ${payingDebt.clientNom}.`);
      setPayingDebt(null);
      setPayAmount('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Remboursement refusé.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            aria-label={tp('ws.backToDashboard')}
            title={tp('ws.backToDashboard')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:border-[#0040CC] hover:bg-[#EFF6FF] hover:text-[#0040CC] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8] dark:hover:bg-[#132052] dark:hover:text-[#38BDF8] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#070B2E] dark:text-[#F1F5F9] sm:text-3xl">
            {t.workspace.debts}
          </h1>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            disabled={readOnly}
            onClick={() => setShowCreate(true)}
            className="inline-flex w-fit items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] dark:bg-[#16A34A] dark:hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {tp('dashboard.newDebt')}
          </button>
        </div>
      </div>

      {/* Filter tabs + totals */}
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <div
          role="tablist"
          className="inline-flex flex-wrap items-center justify-center rounded-xl border border-[#DCE4F0] bg-white p-1 dark:border-[#22326B] dark:bg-[#0D163D]"
        >
          {(
            [
              { id: 'all', label: 'Toutes' },
              { id: 'active', label: 'En attente' },
              { id: 'en_retard', label: 'En retard' },
              { id: 'soldee', label: 'Soldées' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#000073] text-white dark:bg-[#1D5BFF]'
                  : 'text-[#52607A] hover:text-[#070B2E] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#52607A] dark:text-[#94A3B8] tabular-nums">
          <span>
            Reste total :{' '}
            <strong className="font-mono text-[#070B2E] dark:text-[#F1F5F9]">
              {formatMoney(data.summary.dettesTotalReste, currency)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#B45309] dark:text-[#FBBF24]">
            En retard :{' '}
            <strong className="font-mono">
              {formatMoney(data.summary.dettesEnRetardTotal, currency)}
            </strong>
          </span>
        </div>
      </div>

      {/* Debts list */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE4F0] bg-white px-6 py-12 text-center text-sm text-[#52607A] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#94A3B8]">
            Aucune dette dans cette vue.
          </div>
        ) : (
          filtered.map((d) => {
            const pct =
              d.montantInitial > 0
                ? Math.min(100, Math.round((d.totalRembourse / d.montantInitial) * 100))
                : 0;
            return (
              <div
                key={d.idDette}
                className="rounded-2xl border border-[#DCE4F0] bg-white p-6 dark:border-[#22326B] dark:bg-[#0D163D]"
              >
                {/* Top row: client name on left, status icon at the far opposite edge */}
                <div className="flex w-full items-center justify-between gap-3">
                  <h2 className="min-w-0 truncate font-display text-lg font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                    {d.clientNom}
                  </h2>
                  <span
                    title={labelDetteStatut(d.statut)}
                    aria-label={labelDetteStatut(d.statut)}
                    className={`inline-flex shrink-0 items-center justify-center ${statusClass(d.statut)}`}
                  >
                    {statusIcon(d.statut)}
                  </span>
                </div>

                <div className="mt-1 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#52607A] dark:text-[#94A3B8]">
                      {d.clientTelephone && <span>{d.clientTelephone}</span>}
                      {d.clientTelephone && <span aria-hidden="true">·</span>}
                      <span>Échéance : {formatDateOnly(d.dateLimite)}</span>
                      {(!d.articles || d.articles.length === 0) && d.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{d.note}</span>
                        </>
                      )}
                    </div>

                    {d.articles && d.articles.length > 0 && (
                      <div className="space-y-1 pt-0.5">
                        {d.articles.map((art, idx) => (
                          <div
                            key={`${d.idDette}-art-${idx}`}
                            className="flex flex-wrap items-center gap-x-2 text-xs text-[#070B2E] dark:text-[#F1F5F9]"
                          >
                            {art.codeProduit && art.codeProduit !== '—' && (
                              <span className="font-mono font-semibold text-[#0040CC] dark:text-[#38BDF8]">
                                {art.codeProduit}
                              </span>
                            )}
                            <span className="font-medium">{art.nom}</span>
                            <span className="font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                              {art.prixUnitaire
                                ? `${art.quantite} × ${formatMoney(art.prixUnitaire, currency)}`
                                : `×${art.quantite}`}
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                              · {formatMoney(art.montantTotal, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-5 sm:shrink-0 sm:text-right">
                    <div>
                      <div className="text-xs text-[#52607A] dark:text-[#94A3B8]">Reste à payer</div>
                      <div
                        className={`font-mono text-xl font-bold tabular-nums ${
                          d.enRetard
                            ? 'text-[#DC2626] dark:text-[#F87171]'
                            : d.statut === 'soldee'
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#000073] dark:text-[#38BDF8]'
                        }`}
                      >
                        {formatMoney(d.reste, currency)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                        Initial {formatMoney(d.montantInitial, currency)}
                      </div>
                    </div>

                    {d.reste > 0 && (
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          setPayingDebt(d);
                          setPayAmount(String(d.reste));
                        }}
                        className="rounded-lg bg-[#000073] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Rembourser
                      </button>
                    )}
                  </div>
                </div>

                {/* Repayment progress bar */}
                <div className="mt-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EEF7] dark:bg-[#1E2E68]">
                    <div
                      className={`h-full transition-all ${
                        d.statut === 'soldee'
                          ? 'bg-[#16A34A]'
                          : d.enRetard
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#0040CC] dark:bg-[#38BDF8]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                    <span>Remboursé : {formatMoney(d.totalRembourse, currency)}</span>
                    <span>{pct} %</span>
                  </div>
                </div>

                {/* Repayment history */}
                {d.remboursements.length > 0 && (
                  <div className="mt-4 border-t border-[#DCE4F0] pt-3 dark:border-[#22326B]">
                    <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                      Versements enregistrés
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#070B2E] dark:text-[#F1F5F9]">
                      {d.remboursements.map((r) => (
                        <span key={r.idRemb} className="font-mono tabular-nums">
                          +{formatMoney(r.montant, currency)}{' '}
                          <span className="font-sans text-[#52607A] dark:text-[#94A3B8]">
                            ({labelPaymentMode(r.mode)} · {formatDateOnly(r.dateRemb)})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Create Debt Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020638]/60 p-4 backdrop-blur-xs dark:bg-black/75">
          <div className="max-h-[90vh] w-full max-w-xl overflow-x-hidden overflow-y-auto rounded-2xl border border-[#DCE4F0] bg-white shadow-2xl [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#22326B] dark:bg-[#0D163D]">
            {/* Solid blue header banner without subtitle */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-[#0040CC] px-6 py-4 text-white dark:bg-[#1D5BFF]">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                Nouvelle dette
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-white/80 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Client existant
                  <select
                    value={idClient}
                    onChange={(e) => setIdClient(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] [&>option]:text-[#070B2E] dark:[&>option]:bg-[#0D163D] dark:[&>option]:text-[#F1F5F9]"
                  >
                    <option value="">Créer un nouveau client</option>
                    {data.clients.map((c) => (
                      <option key={c.idClient} value={c.idClient}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Date limite
                  <input
                    type="date"
                    required
                    value={dateLimite}
                    onChange={(e) => setDateLimite(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] dark:[color-scheme:dark]"
                  />
                </label>
              </div>

              {selectedClient ? (
                <div className="rounded-xl border border-[#DCE4F0] bg-[#F4F7FC]/80 p-3.5 dark:border-[#22326B] dark:bg-[#132052]/60">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                        Nom complet
                      </div>
                      <div className="mt-0.5 truncate font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                        {selectedClient.nom}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                        Téléphone
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[#070B2E] dark:text-[#F1F5F9]">
                        {selectedClient.telephone || 'Non renseigné'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                        Dettes ouvertes
                      </div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                        {selectedClient.nbDettesOuvertes}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                        Total dû actuel
                      </div>
                      <div
                        className={`mt-0.5 font-mono font-bold tabular-nums ${
                          selectedClient.totalDu > 0
                            ? 'text-[#DC2626] dark:text-[#F87171]'
                            : 'text-[#16A34A] dark:text-[#4ADE80]'
                        }`}
                      >
                        {formatMoney(selectedClient.totalDu, currency)}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Nom complet
                    <input
                      type="text"
                      required
                      value={newNom}
                      onChange={(e) => setNewNom(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Téléphone
                    <input
                      type="text"
                      value={newTel}
                      onChange={(e) => setNewTel(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                </div>
              )}

              {/* Informations marchandises */}
              <div className="space-y-3 border-t border-[#DCE4F0] pt-4 dark:border-[#22326B]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                    Informations marchandises
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                    {articles.length} article{articles.length > 1 ? 's' : ''}
                  </span>
                </div>

                <datalist id="debt-product-codes">
                  {sortedProducts.map((prod) => (
                    <option key={prod.idProduit} value={prod.codeProduit}>
                      {prod.nom}
                    </option>
                  ))}
                </datalist>

                <div className="space-y-3">
                  {articles.map((item, idx) => {
                    const matched = productsByCode.get(item.codeProduit.trim().toUpperCase());
                    const rowTotal = computeLineTotal(item);
                    const totalRequestedForProduct = matched
                      ? (requestedQtyByProductId.get(matched.idProduit) ?? 0)
                      : 0;
                    const overStock = Boolean(matched && totalRequestedForProduct > matched.stock);

                    return (
                      <div
                        key={item.key}
                        className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#F4F7FC]/70 dark:border-[#22326B] dark:bg-[#132052]/50"
                      >
                        <div className="p-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#52607A] dark:text-[#94A3B8]">
                              Marchandise {idx + 1}
                            </span>
                            {articles.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeArticleRow(item.key)}
                                aria-label={`Supprimer la marchandise ${idx + 1}`}
                                title="Supprimer cette marchandise"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#DC2626] transition-colors hover:bg-[#FEE2E2] dark:text-[#F87171] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="block text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                              Code
                              <input
                                type="text"
                                list="debt-product-codes"
                                value={item.codeProduit}
                                onChange={(e) => updateArticleCode(item.key, e.target.value)}
                                placeholder="Ex. CER01"
                                autoComplete="off"
                                className="mt-1 w-full rounded-lg border border-[#DCE4F0] bg-white px-2.5 py-2 font-mono text-xs font-semibold uppercase text-[#070B2E] placeholder:normal-case placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                              />
                            </label>

                            <label className="block text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                              Nom
                              <input
                                type="text"
                                required
                                value={item.nom}
                                onChange={(e) =>
                                  updateArticleField(item.key, 'nom', e.target.value)
                                }
                                placeholder="Nom de la marchandise"
                                className="mt-1 w-full rounded-lg border border-[#DCE4F0] bg-white px-2.5 py-2 text-xs text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                              />
                            </label>

                            <label className="block text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                              Quantité
                              <input
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={item.quantite}
                                onChange={(e) =>
                                  updateArticleField(item.key, 'quantite', e.target.value)
                                }
                                className={`mt-1 w-full rounded-lg border bg-white px-2.5 py-2 font-mono text-xs tabular-nums focus:outline-none dark:bg-[#0D163D] ${
                                  overStock
                                    ? 'border-[#DC2626] text-[#DC2626] focus:border-[#DC2626] dark:border-[#F87171] dark:text-[#F87171]'
                                    : 'border-[#DCE4F0] text-[#070B2E] focus:border-[#0040CC] dark:border-[#22326B] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]'
                                }`}
                              />
                            </label>

                            <label className="block text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                              Prix unitaire ({currency})
                              <input
                                type="number"
                                min="1"
                                step="any"
                                required
                                value={item.prixUnitaire}
                                onChange={(e) =>
                                  updateArticleField(item.key, 'prixUnitaire', e.target.value)
                                }
                                placeholder="0"
                                className="mt-1 w-full rounded-lg border border-[#DCE4F0] bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[#DCE4F0] bg-white/80 px-3 py-2 text-[11px] dark:border-[#22326B] dark:bg-[#0D163D]/70">
                          <div className="min-w-0 truncate">
                            {matched ? (
                              overStock ? (
                                <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                                  Stock insuffisant (dispo : {matched.stock} {matched.uniteBase})
                                </span>
                              ) : (
                                <span className="text-[#52607A] dark:text-[#94A3B8]">
                                  Stock disponible :{' '}
                                  <strong className="font-mono tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                                    {matched.stock} {matched.uniteBase}
                                  </strong>
                                </span>
                              )
                            ) : (
                              <span className="text-[#52607A] dark:text-[#94A3B8]">
                                Montant total
                              </span>
                            )}
                          </div>
                          <div className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                            {formatMoney(rowTotal, currency)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={addArticleRow}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#0040CC]/50 bg-[#EFF6FF]/60 px-3 py-2 text-xs font-semibold text-[#0040CC] transition-colors hover:border-[#0040CC] hover:bg-[#EFF6FF] dark:border-[#38BDF8]/40 dark:bg-[#132052]/60 dark:text-[#38BDF8] dark:hover:border-[#38BDF8] dark:hover:bg-[#132052] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter une marchandise
                </button>
              </div>

              {/* Computed total + Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE4F0] pt-4 dark:border-[#22326B]">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52607A] dark:text-[#94A3B8]">
                    Total de la dette
                  </div>
                  <div className="font-mono text-lg font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                    {formatMoney(articlesTotal, currency)}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || articlesTotal <= 0 || hasOverStock}
                    className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] dark:bg-[#DC2626] dark:hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    Enregistrer
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Repayment Modal */}
      {payingDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020638]/60 p-4 backdrop-blur-xs dark:bg-black/75">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE4F0] bg-white p-6 shadow-2xl dark:border-[#22326B] dark:bg-[#0D163D]">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE4F0] pb-3 dark:border-[#22326B]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                  Enregistrer un remboursement
                </h2>
                <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {payingDebt.clientNom} · reste actuel :{' '}
                  <strong className="font-mono text-[#070B2E] dark:text-[#F1F5F9]">
                    {formatMoney(payingDebt.reste, currency)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setPayingDebt(null)}
                className="rounded-lg p-1 text-[#52607A] hover:bg-[#F4F7FC] dark:text-[#94A3B8] dark:hover:bg-[#132052]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRepaySubmit} className="mt-4 space-y-4">
              <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                Montant remboursé ({currency})
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                />
                <span className="mt-1 block text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                  Un montant supérieur au reste est automatiquement refusé par le serveur.
                </span>
              </label>

              <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                Mode de paiement
                <select
                  value={payMode}
                  onChange={(e) =>
                    setPayMode(e.target.value as 'especes' | 'mobile_money' | 'virement')
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] [&>option]:text-[#070B2E] dark:[&>option]:bg-[#0D163D] dark:[&>option]:text-[#F1F5F9]"
                >
                  <option value="mobile_money">Mobile Money</option>
                  <option value="especes">Espèces</option>
                  <option value="virement">Virement</option>
                </select>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#000073] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] disabled:opacity-50 cursor-pointer"
                >
                  Valider le versement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
