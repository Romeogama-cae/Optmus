import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Calendar, Check, History, Search } from 'lucide-react';
import type { WorkspaceBootstrap } from '../../types/optimus';
import { recordPurchase, type ApiContext } from '../../lib/api';
import { formatDateShort, formatMoney } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useProfileI18n } from '../../i18n/profile';
import type { WorkspaceTab } from './DashboardTab';

interface PurchasesTabProps {
  data: WorkspaceBootstrap;
  ctx: ApiContext;
  readOnly: boolean;
  onUpdated: (next: WorkspaceBootstrap) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

interface PurchaseRow {
  rowKey: string;
  cardinal: string;
  dateShort: string;
  codeProduit: string;
  produitNom: string;
  categorieNom: string;
  uniteBase: string;
  prixInitial: number;
  quantite: number;
  total: number;
}

interface DateHistorySummary {
  dateKey: string;
  dateShort: string;
  nbAchats: number;
  nbLignes: number;
  quantiteTotale: number;
  totalJour: number;
  isToday: boolean;
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoToLocalDateKey(iso: string): string {
  if (!iso) return '';
  if (iso.length === 10) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return toDateKey(d);
}

function formatKeyShort(dateKey: string): string {
  if (!dateKey || dateKey.length < 10) return dateKey;
  const [y, m, d] = dateKey.slice(0, 10).split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

export function PurchasesTab({ data, ctx, readOnly, onUpdated, onNotify, onNavigate }: PurchasesTabProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const currency = data.organisation.devise;
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  const ajouts = useMemo(() => data.ajouts ?? [], [data.ajouts]);

  const productsMap = useMemo(
    () => new Map(data.produits.map((p) => [p.idProduit, p])),
    [data.produits]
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

  // Aggregate purchases by calendar day (newest first) for the date history & day filter
  const dateSummaries = useMemo<DateHistorySummary[]>(() => {
    const map = new Map<
      string,
      {
        nbAchats: number;
        nbLignes: number;
        quantiteTotale: number;
        totalJour: number;
        dateShort: string;
      }
    >();

    for (const a of ajouts) {
      const key = isoToLocalDateKey(a.dateAjout);
      if (!key) continue;
      const curr = map.get(key) ?? {
        nbAchats: 0,
        nbLignes: 0,
        quantiteTotale: 0,
        totalJour: 0,
        dateShort: formatDateShort(a.dateAjout),
      };
      curr.nbAchats += 1;
      for (const l of a.lignesDetail) {
        curr.nbLignes += 1;
        curr.quantiteTotale += l.quantite;
        curr.totalJour += l.prixAchat * l.quantite;
      }
      map.set(key, curr);
    }

    return Array.from(map.entries())
      .map(([dateKey, info]) => ({
        dateKey,
        dateShort: info.dateShort,
        nbAchats: info.nbAchats,
        nbLignes: info.nbLignes,
        quantiteTotale: info.quantiteTotale,
        totalJour: info.totalJour,
        isToday: dateKey === todayKey,
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [ajouts, todayKey]);

  const summaryByDate = useMemo(
    () => new Map(dateSummaries.map((s) => [s.dateKey, s])),
    [dateSummaries]
  );
  const recentPurchaseDates = useMemo(() => dateSummaries.slice(0, 7), [dateSummaries]);
  const hasTodayPurchase = summaryByDate.has(todayKey);

  // Default to today so the entry form is immediately available
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));
  const [viewMode, setViewMode] = useState<'day' | 'history'>('day');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filterOpen) return;
    function handleOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setFilterOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setFilterOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [filterOpen]);

  const [referenceCode, setReferenceCode] = useState('');
  const [prixInitial, setPrixInitial] = useState('');
  const [quantite, setQuantite] = useState('1');
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const normalizedRef = referenceCode.trim().toUpperCase();
  const matchedProduct = normalizedRef ? productsByCode.get(normalizedRef) : undefined;
  const refNotFound = normalizedRef.length > 0 && !matchedProduct;

  const parsedPrice = Number(prixInitial);
  const hasValidPrice =
    prixInitial.trim() !== '' && Number.isFinite(parsedPrice) && parsedPrice >= 0;
  const parsedQty = Number(quantite);
  const hasValidQty = quantite.trim() !== '' && Number.isFinite(parsedQty) && parsedQty > 0;
  const entryTotal = hasValidPrice && hasValidQty ? parsedPrice * parsedQty : 0;
  const canSubmit =
    !readOnly && !submitting && Boolean(matchedProduct) && hasValidPrice && hasValidQty;

  // Build rows strictly for the selected date (each new day starts a fresh table at 001)
  const selectedDayRows = useMemo<PurchaseRow[]>(() => {
    const dayPurchases = ajouts.filter(
      (a) => isoToLocalDateKey(a.dateAjout) === selectedDate
    );
    const rows: PurchaseRow[] = [];
    let counter = 1;
    for (const a of dayPurchases) {
      const dateShort = formatDateShort(a.dateAjout);
      for (const l of a.lignesDetail) {
        const prod = productsMap.get(l.idProduit);
        rows.push({
          rowKey: `${a.idAjout}-${l.idLigne}`,
          cardinal: String(counter).padStart(3, '0'),
          dateShort,
          codeProduit: prod?.codeProduit ?? l.codeProduit,
          produitNom: prod?.nom ?? l.produitNom,
          categorieNom: prod?.categorieNom ?? l.categorieNom,
          uniteBase: prod?.uniteBase ?? l.uniteBase,
          prixInitial: l.prixAchat,
          quantite: l.quantite,
          total: l.prixAchat * l.quantite,
        });
        counter += 1;
      }
    }
    return rows;
  }, [ajouts, productsMap, selectedDate]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return selectedDayRows;
    return selectedDayRows.filter(
      (r) =>
        r.cardinal.includes(q) ||
        r.dateShort.toLowerCase().includes(q) ||
        r.codeProduit.toLowerCase().includes(q) ||
        r.produitNom.toLowerCase().includes(q) ||
        r.categorieNom.toLowerCase().includes(q) ||
        r.uniteBase.toLowerCase().includes(q)
    );
  }, [selectedDayRows, query]);

  const selectedDaySummary = summaryByDate.get(selectedDate);
  const dayTotalPurchasesCount = selectedDaySummary?.nbAchats ?? 0;
  const filteredQtyTotal = useMemo(
    () => filteredRows.reduce((sum, r) => sum + r.quantite, 0),
    [filteredRows]
  );
  const filteredAmountTotal = useMemo(
    () => filteredRows.reduce((sum, r) => sum + r.total, 0),
    [filteredRows]
  );

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return dateSummaries;
    return dateSummaries.filter(
      (d) =>
        d.dateShort.toLowerCase().includes(q) ||
        d.dateKey.includes(q) ||
        (d.isToday && 'aujourd’hui'.includes(q)) ||
        (d.isToday && "aujourd'hui".includes(q))
    );
  }, [dateSummaries, query]);

  const historyTotalAmount = useMemo(
    () => filteredHistory.reduce((sum, d) => sum + d.totalJour, 0),
    [filteredHistory]
  );
  const historyTotalPurchasesCount = useMemo(
    () => filteredHistory.reduce((sum, d) => sum + d.nbAchats, 0),
    [filteredHistory]
  );
  const historyTotalQty = useMemo(
    () => filteredHistory.reduce((sum, d) => sum + d.quantiteTotale, 0),
    [filteredHistory]
  );

  const selectedDateLabel = formatKeyShort(selectedDate);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!matchedProduct) {
      onNotify('error', 'Veuillez saisir une référence (numéro de série) valide.');
      return;
    }
    if (!hasValidPrice) {
      onNotify('error', 'Veuillez saisir un prix initial valide.');
      return;
    }
    if (!hasValidQty) {
      onNotify('error', 'Veuillez saisir une quantité supérieure à zéro.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordPurchase(ctx, {
        lignes: [
          {
            idProduit: matchedProduct.idProduit,
            quantite: parsedQty,
            prixAchat: parsedPrice,
          },
        ],
        dateAjout: selectedDate,
      });
      onUpdated(res.workspace);
      setViewMode('day');
      setQuery('');
      onNotify(
        'success',
        `Achat enregistré (${formatMoney(res.total, currency)}). Stock et inventaire mis à jour.`
      );
      setReferenceCode('');
      setPrixInitial('');
      setQuantite('1');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Achat refusé.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header with back arrow + circular red filter icon below title */}
      <div className="min-w-0 space-y-2">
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
            {t.workspace.purchases}
          </h1>
        </div>

        <div className="flex justify-end">
          <div ref={filterRef} className="relative inline-block">
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-label="Filtrer par date des derniers achats"
              aria-expanded={filterOpen}
              aria-haspopup="menu"
              title="Filtrer par date des derniers achats"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-white shadow-sm transition-colors cursor-pointer ${
                filterOpen
                  ? 'bg-[#B91C1C] ring-4 ring-[#DC2626]/25 dark:bg-[#DC2626] dark:ring-[#F87171]/30'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#DC2626] dark:hover:bg-[#B91C1C]'
              }`}
            >
              <Calendar className="h-4 w-4" />
            </button>

            {filterOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-lg dark:border-[#22326B] dark:bg-[#0D163D]"
              >
                {!hasTodayPurchase && (
                  <div className="border-b border-[#DCE4F0] dark:border-[#22326B]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSelectedDate(todayKey);
                        setViewMode('day');
                        setFilterOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        viewMode === 'day' && selectedDate === todayKey
                          ? 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#172554] dark:text-[#38BDF8]'
                          : 'text-[#070B2E] hover:bg-[#F4F7FC] dark:text-[#F1F5F9] dark:hover:bg-[#132052]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold">
                          Aujourd’hui · {formatKeyShort(todayKey)}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                          Nouvelle saisie du jour
                        </div>
                      </div>
                      {viewMode === 'day' && selectedDate === todayKey && (
                        <Check className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                  </div>
                )}

                <div className="border-b border-[#DCE4F0] bg-[#F4F7FC] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#52607A] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#94A3B8]">
                  Dates des derniers achats
                </div>
                <div className="max-h-80 divide-y divide-[#DCE4F0]/60 overflow-y-auto dark:divide-[#22326B]/60">
                  {recentPurchaseDates.length === 0 ? (
                    <div className="px-3.5 py-4 text-center text-xs text-[#52607A] dark:text-[#94A3B8]">
                      Aucun achat enregistré.
                    </div>
                  ) : (
                    recentPurchaseDates.map((info) => {
                      const active = viewMode === 'day' && selectedDate === info.dateKey;
                      const label = info.isToday
                        ? `Aujourd’hui · ${info.dateShort}`
                        : info.dateShort;
                      return (
                        <button
                          key={info.dateKey}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setSelectedDate(info.dateKey);
                            setViewMode('day');
                            setFilterOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#172554] dark:text-[#38BDF8]'
                              : 'text-[#070B2E] hover:bg-[#F4F7FC] dark:text-[#F1F5F9] dark:hover:bg-[#132052]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{label}</div>
                            <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                              {info.nbAchats} achat{info.nbAchats > 1 ? 's' : ''} ·{' '}
                              {formatMoney(info.totalJour, currency)}
                            </div>
                          </div>
                          {active && <Check className="h-4 w-4 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="border-t border-[#DCE4F0] bg-[#F4F7FC] p-1.5 dark:border-[#22326B] dark:bg-[#132052]">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setViewMode('history');
                      setQuery('');
                      setFilterOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      viewMode === 'history'
                        ? 'bg-[#0040CC] text-white dark:bg-[#1D5BFF]'
                        : 'text-[#0040CC] hover:bg-white dark:text-[#38BDF8] dark:hover:bg-[#0D163D]'
                    }`}
                  >
                    <History className="h-3.5 w-3.5" />
                    Historique des dates ({dateSummaries.length})
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Purchase entry form with blue banner: paired 2-by-2 horizontally with Nom centered (only shown on today's date) */}
      {viewMode === 'day' && selectedDate === todayKey && (
        <form
          onSubmit={handleSubmit}
          className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]"
        >
          <div className="bg-[#0040CC] px-5 py-3 text-sm font-semibold text-white dark:bg-[#1338A8] sm:px-6">
            Enregistrement d’achat
          </div>

          <div className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
            {/* Pair 1: Référence | Date */}
            <div className="grid grid-cols-2 divide-x divide-[#DCE4F0] dark:divide-[#22326B]">
              <label className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Référence
                </span>
                <input
                  type="text"
                  list="purchases-product-references"
                  aria-label="Référence"
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder="Ex. CER01"
                  autoComplete="off"
                  className={`w-full rounded-lg border bg-[#F4F7FC] px-3 py-2 font-mono text-xs font-semibold uppercase text-[#070B2E] placeholder:normal-case placeholder:font-normal placeholder:text-[#52607A] focus:bg-white focus:outline-none dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:bg-[#132052] ${
                    refNotFound
                      ? 'border-[#DC2626] focus:border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#DCE4F0] focus:border-[#0040CC] dark:border-[#22326B] dark:focus:border-[#38BDF8]'
                  }`}
                />
                <datalist id="purchases-product-references">
                  {sortedProducts.map((prod) => (
                    <option key={prod.idProduit} value={prod.codeProduit}>
                      {prod.nom} ({prod.categorieNom})
                    </option>
                  ))}
                </datalist>
              </label>

              <div className="flex min-w-0 flex-col justify-center gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Date
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                  {selectedDateLabel}
                </span>
              </div>
            </div>

            {/* Centered full-width: Nom */}
            <div className="flex flex-col items-center justify-center gap-1 bg-[#F4F7FC]/60 px-5 py-4 text-center dark:bg-[#132052]/40 sm:px-6">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#52607A] dark:text-[#94A3B8]">
                Nom
              </span>
              <span className="text-base font-bold text-[#FF8800]">
                {matchedProduct ? (
                  matchedProduct.nom
                ) : (
                  <span className="font-normal text-[#94A3B8]">—</span>
                )}
              </span>
            </div>

            {/* Pair 2: Catégorie | Unité */}
            <div className="grid grid-cols-2 divide-x divide-[#DCE4F0] dark:divide-[#22326B]">
              <div className="flex min-w-0 flex-col gap-1 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Catégorie
                </span>
                <span className="truncate text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  {matchedProduct ? (
                    matchedProduct.categorieNom
                  ) : (
                    <span className="font-normal text-[#94A3B8]">—</span>
                  )}
                </span>
              </div>

              <div className="flex min-w-0 flex-col gap-1 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Unité
                </span>
                <span className="text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  {matchedProduct ? (
                    matchedProduct.uniteBase
                  ) : (
                    <span className="font-normal text-[#94A3B8]">—</span>
                  )}
                </span>
              </div>
            </div>

            {/* Pair 3: Prix initial | Quantité */}
            <div className="grid grid-cols-2 divide-x divide-[#DCE4F0] dark:divide-[#22326B]">
              <label className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Prix initial
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  aria-label="Prix initial"
                  value={prixInitial}
                  onChange={(e) => setPrixInitial(e.target.value)}
                  placeholder={matchedProduct ? String(matchedProduct.prixAchat) : '0'}
                  className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-xs tabular-nums text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] dark:focus:bg-[#132052]"
                />
              </label>

              <label className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Quantité
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  aria-label="Quantité"
                  value={quantite}
                  onChange={(e) => setQuantite(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-xs tabular-nums text-[#070B2E] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] dark:focus:bg-[#132052]"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#DCE4F0] bg-[#F4F7FC] px-4 py-3.5 dark:border-[#22326B] dark:bg-[#132052] sm:px-6">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52607A] dark:text-[#94A3B8]">
                Total
              </div>
              <div className="font-mono text-lg font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                {formatMoney(entryTotal, currency)}
              </div>
              <div className="text-xs">
                {refNotFound ? (
                  <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                    Référence « {normalizedRef} » introuvable.
                  </span>
                ) : matchedProduct ? (
                  <span className="text-[#52607A] dark:text-[#94A3B8]">
                    Stock actuel :{' '}
                    <strong className="font-mono tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                      {matchedProduct.stock} {matchedProduct.uniteBase}
                    </strong>
                    {hasValidQty && (
                      <>
                        {' '}
                        →{' '}
                        <strong className="font-mono tabular-nums text-[#16A34A] dark:text-[#4ADE80]">
                          {matchedProduct.stock + parsedQty}
                        </strong>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="text-[#52607A] dark:text-[#94A3B8]">
                    Saisissez la référence pour charger automatiquement l’article.
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="shrink-0 whitespace-nowrap rounded-xl bg-[#16A34A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#16A34A] dark:hover:bg-[#15803D] cursor-pointer"
            >
              {submitting ? 'Confirmation...' : 'Confirmer'}
            </button>
          </div>
        </form>
      )}

      {/* Main table: daily purchases or toggleable date history */}
      <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE4F0] px-4 py-4 dark:border-[#22326B] lg:flex-row lg:items-center sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
              {viewMode === 'day'
                ? `Achats du ${selectedDateLabel}${selectedDate === todayKey ? ' (Aujourd’hui)' : ''}`
                : `Historique des dates (${dateSummaries.length})`}
            </h2>
            <p className="mt-0.5 text-xs tabular-nums text-[#52607A] dark:text-[#94A3B8]">
              {viewMode === 'day'
                ? `${dayTotalPurchasesCount} achat${dayTotalPurchasesCount > 1 ? 's' : ''} enregistré${dayTotalPurchasesCount > 1 ? 's' : ''} · ${selectedDayRows.length} ligne${selectedDayRows.length > 1 ? 's' : ''}`
                : 'Chaque jour ouvre un nouveau tableau. Cliquez sur une date pour afficher ses achats.'}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52607A] dark:text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                viewMode === 'day'
                  ? 'Rechercher N°, code, nom...'
                  : 'Rechercher une date...'
              }
              className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] py-2 pl-9 pr-3 text-xs text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8] dark:focus:bg-[#132052]"
            />
          </div>
        </div>

        {viewMode === 'day' ? (
          filteredRows.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#52607A] dark:text-[#94A3B8]">
              {selectedDayRows.length === 0
                ? `Aucun achat enregistré le ${selectedDateLabel}.`
                : 'Aucune ligne ne correspond à votre recherche pour cette date.'}
            </div>
          ) : (
            <div className="w-full overflow-x-auto touch-pan-x">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#0040CC] bg-[#0040CC] text-white dark:border-[#1338A8] dark:bg-[#1338A8]">
                    <th className="whitespace-nowrap px-4 py-3 font-semibold sm:px-6">N°</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Date</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Code</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Nom</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Catégorie</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Unité</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Prix initial
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Quantité</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold sm:px-6">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.rowKey}
                      className="hover:bg-[#F4F7FC]/60 dark:hover:bg-[#132052]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9] sm:px-6">
                        {row.cardinal}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                        {row.dateShort}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-medium text-[#0040CC] dark:text-[#38BDF8]">
                        {row.codeProduit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                        {row.produitNom}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#52607A] dark:text-[#94A3B8]">
                        {row.categorieNom}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#070B2E] dark:text-[#F1F5F9]">
                        {row.uniteBase}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                        {formatMoney(row.prixInitial, currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                        {row.quantite}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#0040CC] dark:text-[#38BDF8] sm:px-6">
                        {formatMoney(row.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9]">
                    <td
                      colSpan={7}
                      className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold sm:px-6"
                    >
                      Total
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                      {filteredQtyTotal}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8] sm:px-6">
                      {formatMoney(filteredAmountTotal, currency)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )
        ) : filteredHistory.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#52607A] dark:text-[#94A3B8]">
            {dateSummaries.length === 0
              ? 'Aucune date enregistrée pour le moment.'
              : 'Aucune date ne correspond à votre recherche.'}
          </div>
        ) : (
          <div className="w-full overflow-x-auto touch-pan-x">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#0040CC] bg-[#0040CC] text-white dark:border-[#1338A8] dark:bg-[#1338A8]">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold sm:px-6">Date</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Achats</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Lignes</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                    Quantité totale
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold sm:px-6">
                    Total du jour
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
                {filteredHistory.map((d) => {
                  const isActive = d.dateKey === selectedDate;
                  return (
                    <tr
                      key={d.dateKey}
                      onClick={() => {
                        setSelectedDate(d.dateKey);
                        setViewMode('day');
                        setQuery('');
                      }}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#EFF6FF] dark:bg-[#172554]/80'
                          : 'hover:bg-[#F4F7FC]/70 dark:hover:bg-[#132052]/60'
                      }`}
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold text-[#0040CC] dark:text-[#38BDF8] sm:px-6">
                        {d.dateShort}
                        {d.isToday && (
                          <span className="ml-2 font-sans text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                            (Aujourd’hui)
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                        {d.nbAchats}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                        {d.nbLignes}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                        {d.quantiteTotale}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold tabular-nums text-[#000073] dark:text-white sm:px-6">
                        {formatMoney(d.totalJour, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9]">
                  <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold sm:px-6">
                    Total
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums">
                    {historyTotalPurchasesCount}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3" />
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums">
                    {historyTotalQty}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8] sm:px-6">
                    {formatMoney(historyTotalAmount, currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
