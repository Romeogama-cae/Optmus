import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  History,
  Lock,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import type { WorkspaceBootstrap } from '../../types/optimus';
import { recordSale, type ApiContext } from '../../lib/api';
import { formatDateShort, formatMoney } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useProfileI18n } from '../../i18n/profile';
import type { WorkspaceTab } from './DashboardTab';
import { ReceiptModal } from './ReceiptModal';

interface SalesTabProps {
  data: WorkspaceBootstrap;
  ctx: ApiContext;
  readOnly: boolean;
  onUpdated: (next: WorkspaceBootstrap) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

interface SaleRow {
  rowKey: string;
  idVente: string;
  cardinal: string;
  dateShort: string;
  codeProduit: string;
  produitNom: string;
  categorieNom: string;
  uniteBase: string;
  prixVente: number;
  quantite: number;
  total: number;
}

interface SaleCartLine {
  idProduit: string;
  quantite: number;
  prixUnitaire: number;
}

interface DateHistorySummary {
  dateKey: string;
  dateShort: string;
  nbVentes: number;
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

function getLast7DateKeys(todayKey: string): string[] {
  const base = new Date(`${todayKey}T00:00:00`);
  const keys: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    keys.push(toDateKey(d));
  }
  return keys;
}

function getDefaultDueDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return toDateKey(d);
}

export function SalesTab({ data, ctx, readOnly, onUpdated, onNotify, onNavigate }: SalesTabProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const currency = data.organisation.devise;
  const isPatron = data.currentUser.role === 'patron';
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const last7Keys = useMemo(() => getLast7DateKeys(todayKey), [todayKey]);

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

  // Aggregate sales by calendar day (newest first) for the date history & day filter
  const dateSummaries = useMemo<DateHistorySummary[]>(() => {
    const map = new Map<
      string,
      {
        nbVentes: number;
        nbLignes: number;
        quantiteTotale: number;
        totalJour: number;
        dateShort: string;
      }
    >();

    for (const v of data.ventes) {
      const key = isoToLocalDateKey(v.dateVente);
      if (!key) continue;
      const curr = map.get(key) ?? {
        nbVentes: 0,
        nbLignes: 0,
        quantiteTotale: 0,
        totalJour: 0,
        dateShort: formatDateShort(v.dateVente),
      };
      curr.nbVentes += 1;
      for (const l of v.lignesDetail) {
        curr.nbLignes += 1;
        curr.quantiteTotale += l.quantite;
        curr.totalJour += l.prixUnitaire * l.quantite;
      }
      map.set(key, curr);
    }

    return Array.from(map.entries())
      .map(([dateKey, info]) => ({
        dateKey,
        dateShort: info.dateShort,
        nbVentes: info.nbVentes,
        nbLignes: info.nbLignes,
        quantiteTotale: info.quantiteTotale,
        totalJour: info.totalJour,
        isToday: dateKey === todayKey,
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [data.ventes, todayKey]);

  const summaryByDate = useMemo(
    () => new Map(dateSummaries.map((s) => [s.dateKey, s])),
    [dateSummaries]
  );

  // Default to today so the new sale form is immediately available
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

  const [searchInput, setSearchInput] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [prixInitial, setPrixInitial] = useState('');
  const [quantite, setQuantite] = useState('1');
  const [cart, setCart] = useState<SaleCartLine[]>([]);
  const [montantRecu, setMontantRecu] = useState('');
  const [debtClientId, setDebtClientId] = useState('');
  const [debtClientName, setDebtClientName] = useState('');
  const [debtClientPhone, setDebtClientPhone] = useState('');
  const [debtDueDate, setDebtDueDate] = useState(() => getDefaultDueDateKey());
  const [activeReceiptSaleId, setActiveReceiptSaleId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const qtyInputRef = useRef<HTMLInputElement>(null);

  const matchedProduct = selectedProductId ? productsMap.get(selectedProductId) : undefined;
  const trimmedSearch = searchInput.trim().toUpperCase();
  const searchNotFound = trimmedSearch.length > 0 && !matchedProduct;

  // Quantity already reserved in cart for the currently selected product
  const alreadyInCartQty = useMemo(() => {
    if (!matchedProduct) return 0;
    return cart
      .filter((l) => l.idProduit === matchedProduct.idProduit)
      .reduce((sum, l) => sum + l.quantite, 0);
  }, [cart, matchedProduct]);

  const remainingStock = matchedProduct ? Math.max(0, matchedProduct.stock - alreadyInCartQty) : 0;

  // Employees can NEVER modify the catalog price; patrons see the auto-filled price and can adjust it
  const parsedPrice = matchedProduct
    ? isPatron
      ? Number(prixInitial)
      : matchedProduct.prixVente
    : NaN;
  const hasValidPrice = matchedProduct
    ? isPatron
      ? prixInitial.trim() !== '' && Number.isFinite(parsedPrice) && parsedPrice >= 0
      : true
    : false;
  const parsedQty = Number(quantite);
  const hasValidQty = quantite.trim() !== '' && Number.isFinite(parsedQty) && parsedQty > 0;
  const entryOutOfStock = matchedProduct ? matchedProduct.stock <= 0 : false;
  const overStock =
    matchedProduct && hasValidQty ? alreadyInCartQty + parsedQty > matchedProduct.stock : false;
  const entryTotal = matchedProduct && hasValidPrice && hasValidQty ? parsedPrice * parsedQty : 0;

  const canAddLine =
    !readOnly &&
    !submitting &&
    Boolean(matchedProduct) &&
    hasValidPrice &&
    hasValidQty &&
    !entryOutOfStock &&
    !overStock;

  // Validate every cart line against live stock and price rules
  const cartValidation = useMemo(() => {
    const qtyByProduct = new Map<string, number>();
    for (const line of cart) {
      qtyByProduct.set(line.idProduit, (qtyByProduct.get(line.idProduit) ?? 0) + line.quantite);
    }

    const errorsByProduct = new Map<string, string>();
    let totalAmount = 0;
    let totalQty = 0;
    let hasInvalidLine = false;

    for (const line of cart) {
      const prod = productsMap.get(line.idProduit);
      if (!prod) {
        hasInvalidLine = true;
        errorsByProduct.set(line.idProduit, 'Marchandise introuvable.');
        continue;
      }
      const effectivePrice = isPatron ? line.prixUnitaire : prod.prixVente;
      if (!Number.isFinite(effectivePrice) || effectivePrice < 0) {
        hasInvalidLine = true;
        errorsByProduct.set(line.idProduit, 'Prix invalide.');
      }
      if (!Number.isFinite(line.quantite) || line.quantite <= 0) {
        hasInvalidLine = true;
        errorsByProduct.set(line.idProduit, 'Quantité invalide.');
      } else {
        const combined = qtyByProduct.get(line.idProduit) ?? line.quantite;
        if (combined > prod.stock) {
          hasInvalidLine = true;
          errorsByProduct.set(
            line.idProduit,
            `Stock insuffisant (disponible : ${prod.stock} ${prod.uniteBase}).`
          );
        }
      }
      totalQty += Number.isFinite(line.quantite) ? line.quantite : 0;
      totalAmount += (Number.isFinite(effectivePrice) ? effectivePrice : 0) * (Number.isFinite(line.quantite) ? line.quantite : 0);
    }

    return {
      qtyByProduct,
      errorsByProduct,
      totalAmount,
      totalQty,
      hasInvalidLine,
    };
  }, [cart, productsMap, isPatron]);

  // If cart has items, total reflects the cart. Otherwise it previews the single entry being filled.
  const displayTotal = cart.length > 0 ? cartValidation.totalAmount : entryTotal;
  const displayQtyCount = cart.length > 0 ? cartValidation.totalQty : hasValidQty && matchedProduct ? parsedQty : 0;
  const hasItemsReady = cart.length > 0 ? !cartValidation.hasInvalidLine : canAddLine;

  // Cash payment & live change / remaining debt calculations (always in cash)
  const parsedRecu = montantRecu.trim() !== '' ? Number(montantRecu) : NaN;
  const hasValidRecu = montantRecu.trim() !== '' && Number.isFinite(parsedRecu) && parsedRecu >= 0;
  const isPartialPayment = hasItemsReady && displayTotal > 0 && hasValidRecu && parsedRecu < displayTotal;
  const changeDue =
    hasItemsReady && hasValidRecu && parsedRecu >= displayTotal
      ? Math.round((parsedRecu - displayTotal) * 100) / 100
      : 0;
  const remainingDebt = isPartialPayment
    ? Math.round((displayTotal - parsedRecu) * 100) / 100
    : 0;
  const hasDebtClient = Boolean(debtClientId) || debtClientName.trim().length > 0;
  const hasDebtDueDate = debtDueDate.trim().length > 0;
  const debtFieldsValid = !isPartialPayment || (hasDebtClient && hasDebtDueDate);

  const canSubmit =
    !readOnly &&
    !submitting &&
    hasItemsReady &&
    hasValidRecu &&
    debtFieldsValid;

  function handleSearchChange(raw: string) {
    setSearchInput(raw);
    const code = raw.trim().toUpperCase();
    if (!code) {
      setSelectedProductId(null);
      setPrixInitial('');
      return;
    }

    const exact = productsByCode.get(code);
    if (exact) {
      setSelectedProductId(exact.idProduit);
      setPrixInitial(String(exact.prixVente));
      return;
    }

    setSelectedProductId(null);
    setPrixInitial('');
  }

  function resetEntryFields() {
    setSearchInput('');
    setSelectedProductId(null);
    setPrixInitial('');
    setQuantite('1');
  }

  function handleAddToCart() {
    if (!matchedProduct) {
      onNotify('error', 'Veuillez saisir un code du produit valide.');
      return;
    }
    if (!hasValidQty) {
      onNotify('error', 'Veuillez saisir une quantité supérieure à zéro.');
      return;
    }
    if (!hasValidPrice) {
      onNotify('error', 'Veuillez saisir un prix unitaire valide.');
      return;
    }
    if (matchedProduct.stock <= 0) {
      onNotify('error', `Stock épuisé pour ${matchedProduct.nom} (disponible : 0 ${matchedProduct.uniteBase}).`);
      return;
    }
    const nextQtyTotal = alreadyInCartQty + parsedQty;
    if (nextQtyTotal > matchedProduct.stock) {
      onNotify(
        'error',
        `Stock insuffisant pour ${matchedProduct.nom} (disponible : ${matchedProduct.stock} ${matchedProduct.uniteBase}${alreadyInCartQty > 0 ? `, déjà au panier : ${alreadyInCartQty}` : ''}).`
      );
      return;
    }

    const unitPrice = isPatron ? Math.round(parsedPrice * 100) / 100 : matchedProduct.prixVente;

    setCart((prev) => {
      const existingIdx = prev.findIndex((item) => item.idProduit === matchedProduct.idProduit);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantite: updated[existingIdx].quantite + parsedQty,
          prixUnitaire: isPatron ? unitPrice : matchedProduct.prixVente,
        };
        return updated;
      }
      return [
        ...prev,
        {
          idProduit: matchedProduct.idProduit,
          quantite: parsedQty,
          prixUnitaire: unitPrice,
        },
      ];
    });

    resetEntryFields();
  }

  function updateCartLineQty(idProduit: string, nextQty: number) {
    setCart((prev) =>
      prev.map((line) =>
        line.idProduit === idProduit
          ? { ...line, quantite: Number.isFinite(nextQty) ? nextQty : 0 }
          : line
      )
    );
  }

  function updateCartLinePrice(idProduit: string, nextPrice: number) {
    if (!isPatron) return;
    setCart((prev) =>
      prev.map((line) =>
        line.idProduit === idProduit
          ? { ...line, prixUnitaire: Number.isFinite(nextPrice) && nextPrice >= 0 ? nextPrice : 0 }
          : line
      )
    );
  }

  function removeCartLine(idProduit: string) {
    setCart((prev) => prev.filter((line) => line.idProduit !== idProduit));
  }

  // Build rows strictly for the selected date (each new day starts a fresh table at 001)
  const selectedDayRows = useMemo<SaleRow[]>(() => {
    const daySales = data.ventes.filter(
      (v) => isoToLocalDateKey(v.dateVente) === selectedDate
    );
    const rows: SaleRow[] = [];
    let counter = 1;
    for (const v of daySales) {
      const dateShort = formatDateShort(v.dateVente);
      for (const l of v.lignesDetail) {
        const prod = productsMap.get(l.idProduit);
        rows.push({
          rowKey: `${v.idVente}-${l.idLigne}`,
          idVente: v.idVente,
          cardinal: String(counter).padStart(3, '0'),
          dateShort,
          codeProduit: prod?.codeProduit ?? l.codeProduit,
          produitNom: prod?.nom ?? l.produitNom,
          categorieNom: prod?.categorieNom ?? l.categorieNom,
          uniteBase: prod?.uniteBase ?? l.uniteBase,
          prixVente: l.prixUnitaire,
          quantite: l.quantite,
          total: l.prixUnitaire * l.quantite,
        });
        counter += 1;
      }
    }
    return rows;
  }, [data.ventes, productsMap, selectedDate]);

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
  const dayTotalSalesCount = selectedDaySummary?.nbVentes ?? 0;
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
  const historyTotalSalesCount = useMemo(
    () => filteredHistory.reduce((sum, d) => sum + d.nbVentes, 0),
    [filteredHistory]
  );
  const historyTotalQty = useMemo(
    () => filteredHistory.reduce((sum, d) => sum + d.quantiteTotale, 0),
    [filteredHistory]
  );

  const selectedDateLabel = formatKeyShort(selectedDate);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    // Build final lines from cart, or fall back to the single product currently filled in the form
    const linesToSubmit: SaleCartLine[] =
      cart.length > 0
        ? cart
        : matchedProduct
          ? [
              {
                idProduit: matchedProduct.idProduit,
                quantite: parsedQty,
                prixUnitaire: isPatron ? parsedPrice : matchedProduct.prixVente,
              },
            ]
          : [];

    if (linesToSubmit.length === 0) {
      onNotify('error', 'Veuillez sélectionner ou ajouter au moins une marchandise.');
      return;
    }

    // Aggregate quantities per product and verify live stock before submitting
    const qtyByProd = new Map<string, number>();
    for (const line of linesToSubmit) {
      const prod = productsMap.get(line.idProduit);
      if (!prod) {
        onNotify('error', 'Une marchandise sélectionnée est introuvable.');
        return;
      }
      if (!Number.isFinite(line.quantite) || line.quantite <= 0) {
        onNotify('error', `Veuillez saisir une quantité supérieure à zéro pour ${prod.nom}.`);
        return;
      }
      const effectivePrice = isPatron ? line.prixUnitaire : prod.prixVente;
      if (!Number.isFinite(effectivePrice) || effectivePrice < 0) {
        onNotify('error', `Prix invalide pour ${prod.nom}.`);
        return;
      }
      qtyByProd.set(line.idProduit, (qtyByProd.get(line.idProduit) ?? 0) + line.quantite);
    }

    for (const [idProduit, totalReq] of qtyByProd.entries()) {
      const prod = productsMap.get(idProduit)!;
      if (totalReq > prod.stock) {
        onNotify(
          'error',
          `Vente refusée : stock insuffisant pour ${prod.nom} (disponible : ${prod.stock} ${prod.uniteBase}, demandé : ${totalReq}).`
        );
        return;
      }
    }

    const totalToPay = Math.round(
      linesToSubmit.reduce((sum, line) => {
        const prod = productsMap.get(line.idProduit)!;
        const effectivePrice = isPatron ? line.prixUnitaire : prod.prixVente;
        return sum + effectivePrice * line.quantite;
      }, 0) * 100
    ) / 100;

    if (!hasValidRecu) {
      onNotify('error', 'Veuillez saisir le montant reçu en espèces.');
      return;
    }

    const cashReceived = Math.round(parsedRecu * 100) / 100;
    const isDebt = cashReceived < totalToPay;
    if (isDebt && !debtClientId && !debtClientName.trim()) {
      onNotify('error', 'Veuillez renseigner le nom du client pour enregistrer le reste comme dette.');
      return;
    }
    if (isDebt && !debtDueDate.trim()) {
      onNotify('error', 'Veuillez indiquer la date limite de paiement pour la dette.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        lignes: linesToSubmit.map((line) => {
          const base: { idProduit: string; quantite: number; prixUnitaire?: number } = {
            idProduit: line.idProduit,
            quantite: line.quantite,
          };
          // Never send custom price for employees (also enforced server-side)
          if (isPatron) {
            base.prixUnitaire = Math.round(line.prixUnitaire * 100) / 100;
          }
          return base;
        }),
        mode: isDebt ? 'credit' : 'especes',
        montantRecu: cashReceived,
        montantPaye: Math.min(totalToPay, cashReceived),
        dateVente: selectedDate,
      };
      if (isDebt) {
        if (debtClientId) {
          payload.idClient = debtClientId;
        } else {
          payload.nouveauClientNom = debtClientName.trim();
          payload.nouveauClientTelephone = debtClientPhone.trim();
        }
        payload.dateLimite = debtDueDate.trim();
      }

      const res = await recordSale(ctx, payload);
      onUpdated(res.workspace);
      setViewMode('day');
      setQuery('');
      setCart([]);
      resetEntryFields();
      setMontantRecu('');
      setDebtClientId('');
      setDebtClientName('');
      setDebtClientPhone('');
      setDebtDueDate(getDefaultDueDateKey());

      const createdSale =
        (res.idVente ? res.workspace.ventes.find((v) => v.idVente === res.idVente) : undefined) ??
        res.workspace.ventes.find((v) => v.numero === res.numero);
      if (createdSale) {
        setActiveReceiptSaleId(createdSale.idVente);
      }

      const debtSuffix = isDebt
        ? ` · Reste en dette : ${formatMoney(totalToPay - cashReceived, currency)}`
        : cashReceived > totalToPay
          ? ` · Monnaie : ${formatMoney(cashReceived - totalToPay, currency)}`
          : '';
      onNotify(
        'success',
        `Vente ${res.numero} enregistrée (${formatMoney(res.total, currency)}${debtSuffix}). Reçu prêt.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Vente refusée.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header with back arrow + circular green filter icon below title */}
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
            {t.workspace.sales}
          </h1>
        </div>

        <div className="flex justify-end">
          <div ref={filterRef} className="relative inline-block">
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-label="Filtrer par date (7 derniers jours)"
              aria-expanded={filterOpen}
              aria-haspopup="menu"
              title="Filtrer par date (7 derniers jours)"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-white shadow-sm transition-colors cursor-pointer ${
                filterOpen
                  ? 'bg-[#15803D] ring-4 ring-[#16A34A]/25 dark:bg-[#16A34A] dark:ring-[#4ADE80]/30'
                  : 'bg-[#16A34A] hover:bg-[#15803D] dark:bg-[#16A34A] dark:hover:bg-[#15803D]'
              }`}
            >
              <Calendar className="h-4 w-4" />
            </button>

            {filterOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-lg dark:border-[#22326B] dark:bg-[#0D163D]"
              >
                <div className="border-b border-[#DCE4F0] bg-[#F4F7FC] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#52607A] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#94A3B8]">
                  7 derniers jours
                </div>
                <div className="max-h-80 divide-y divide-[#DCE4F0]/60 overflow-y-auto dark:divide-[#22326B]/60">
                  {last7Keys.map((key, idx) => {
                    const active = viewMode === 'day' && selectedDate === key;
                    const info = summaryByDate.get(key);
                    const shortDate = formatKeyShort(key);
                    const label =
                      idx === 0 ? `Aujourd’hui · ${shortDate}` : idx === 1 ? `Hier · ${shortDate}` : shortDate;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSelectedDate(key);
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
                            {info
                              ? `${info.nbVentes} vente${info.nbVentes > 1 ? 's' : ''} · ${formatMoney(info.totalJour, currency)}`
                              : '0 vente'}
                          </div>
                        </div>
                        {active && <Check className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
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

      {/* Sale entry form with blue banner: reference/name autocomplete, auto-fill, multi-item cart & role-locked price */}
      {viewMode === 'day' && selectedDate === todayKey && (
        <form
          onSubmit={handleSubmit}
          className="w-full min-w-0 overflow-visible rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl bg-[#0040CC] px-5 py-3 text-sm font-semibold text-white dark:bg-[#1338A8] sm:px-6">
            <span>Enregistrement de vente</span>
            {!isPatron && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/90">
                <Lock className="h-3.5 w-3.5" />
                Prix de vente verrouillé
              </span>
            )}
          </div>

          <div className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
            {/* Pair 1: Code du produit (half of main banner) | Date */}
            <div className="grid grid-cols-2 divide-x divide-[#DCE4F0] dark:divide-[#22326B]">
              <label
                htmlFor="sales-product-code"
                className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5"
              >
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Code du produit
                </span>
                <input
                  id="sales-product-code"
                  type="text"
                  list="sales-product-codes"
                  aria-label="Code du produit"
                  value={searchInput}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (canAddLine) {
                        handleAddToCart();
                      } else if (matchedProduct) {
                        qtyInputRef.current?.focus();
                      }
                    }
                  }}
                  placeholder="Ex. CER01"
                  autoComplete="off"
                  className={`w-full rounded-lg border bg-[#F4F7FC] px-3 py-2 font-mono text-xs font-semibold uppercase text-[#070B2E] placeholder:normal-case placeholder:font-normal placeholder:text-[#52607A] focus:bg-white focus:outline-none dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:bg-[#132052] ${
                    searchNotFound
                      ? 'border-[#DC2626] focus:border-[#DC2626] dark:border-[#F87171]'
                      : 'border-[#DCE4F0] focus:border-[#0040CC] dark:border-[#22326B] dark:focus:border-[#38BDF8]'
                  }`}
                />
                <datalist id="sales-product-codes">
                  {sortedProducts.map((prod) => (
                    <option key={prod.idProduit} value={prod.codeProduit} />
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

            {/* Pair 3: Prix unitaire (verrouillé pour l’employé) | Quantité */}
            <div className="grid grid-cols-2 divide-x divide-[#DCE4F0] dark:divide-[#22326B]">
              <div className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  <span>Prix unitaire (FC)</span>
                  {!isPatron && <Lock className="h-3 w-3 shrink-0 text-[#52607A] dark:text-[#94A3B8]" />}
                </span>
                {isPatron ? (
                  <input
                    type="number"
                    min="0"
                    step="any"
                    aria-label="Prix unitaire (FC)"
                    value={prixInitial}
                    onChange={(e) => setPrixInitial(e.target.value)}
                    placeholder={matchedProduct ? String(matchedProduct.prixVente) : '0'}
                    disabled={!matchedProduct}
                    className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-xs font-semibold tabular-nums text-[#070B2E] placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] dark:focus:bg-[#132052]"
                  />
                ) : (
                  <div
                    aria-label="Prix unitaire verrouillé"
                    className="flex min-h-[34px] w-full items-center justify-between gap-2 rounded-lg border border-[#DCE4F0] bg-[#EEF2F8] px-3 py-2 font-mono text-xs font-semibold tabular-nums text-[#070B2E] select-none dark:border-[#22326B] dark:bg-[#0A1130] dark:text-[#CBD5E1]"
                  >
                    <span>
                      {matchedProduct ? formatMoney(matchedProduct.prixVente, currency) : '—'}
                    </span>
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
                  </div>
                )}
              </div>

              <label className="flex min-w-0 flex-col gap-1.5 px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                  Quantité
                </span>
                <input
                  ref={qtyInputRef}
                  type="number"
                  min="1"
                  step="1"
                  aria-label="Quantité"
                  value={quantite}
                  onChange={(e) => setQuantite(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (canAddLine) handleAddToCart();
                    }
                  }}
                  className={`w-full rounded-lg border bg-[#F4F7FC] px-3 py-2 font-mono text-xs font-semibold tabular-nums focus:bg-white focus:outline-none dark:bg-[#132052] dark:focus:bg-[#132052] ${
                    overStock || entryOutOfStock
                      ? 'border-[#DC2626] text-[#DC2626] focus:border-[#DC2626] dark:border-[#F87171] dark:text-[#F87171]'
                      : 'border-[#DCE4F0] text-[#070B2E] focus:border-[#0040CC] dark:border-[#22326B] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]'
                  }`}
                />
              </label>
            </div>

            {/* Inline status + Add merchandise button */}
            <div className="flex flex-col gap-3 bg-[#F4F7FC]/40 px-4 py-3 dark:bg-[#132052]/30 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0 text-xs">
                {searchNotFound ? (
                  <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                    Code produit « {trimmedSearch} » introuvable.
                  </span>
                ) : matchedProduct && entryOutOfStock ? (
                  <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                    Stock épuisé pour {matchedProduct.nom} (disponible : 0 {matchedProduct.uniteBase}).
                  </span>
                ) : overStock && matchedProduct ? (
                  <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                    Stock insuffisant : disponible {matchedProduct.stock} {matchedProduct.uniteBase}
                    {alreadyInCartQty > 0 ? ` (${alreadyInCartQty} déjà au panier, reste ${remainingStock})` : ''}.
                  </span>
                ) : matchedProduct ? (
                  <span className="text-[#52607A] dark:text-[#94A3B8]">
                    Stock disponible :{' '}
                    <strong className="font-mono tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                      {remainingStock} {matchedProduct.uniteBase}
                    </strong>
                    {alreadyInCartQty > 0 && ` (${alreadyInCartQty} déjà au panier)`}
                    {' · '}
                    Sous-total :{' '}
                    <strong className="font-mono tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                      {formatMoney(entryTotal, currency)}
                    </strong>
                  </span>
                ) : (
                  <span className="text-[#52607A] dark:text-[#94A3B8]">
                    Saisissez le code du produit pour remplir automatiquement la fiche article.
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!canAddLine}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#0040CC] bg-[#0040CC] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0033A8] disabled:cursor-not-allowed disabled:border-[#DCE4F0] disabled:bg-[#E2E8F0] disabled:text-[#64748B] dark:border-[#1D5BFF] dark:bg-[#1D5BFF] dark:hover:bg-[#174CD6] dark:disabled:border-[#22326B] dark:disabled:bg-[#132052] dark:disabled:text-[#64748B] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter au panier
              </button>
            </div>

            {/* Multi-item cart list */}
            {cart.length > 0 && (
              <div className="bg-white dark:bg-[#0D163D]">
                <div className="flex items-center justify-between gap-2 border-b border-[#DCE4F0] bg-[#EFF6FF]/70 px-4 py-2.5 dark:border-[#22326B] dark:bg-[#132052]/80 sm:px-6">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0040CC] dark:text-[#38BDF8]">
                    <ShoppingCart className="h-3.5 w-3.5" />
                    <span>
                      Panier de vente ({cart.length} article{cart.length > 1 ? 's' : ''} · {cartValidation.totalQty} unité{cartValidation.totalQty > 1 ? 's' : ''})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-[11px] font-semibold text-[#52607A] transition-colors hover:text-[#DC2626] dark:text-[#94A3B8] dark:hover:text-[#F87171] cursor-pointer"
                  >
                    Vider
                  </button>
                </div>

                <div className="overflow-x-auto touch-pan-x">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#DCE4F0] bg-[#F4F7FC] text-[#52607A] dark:border-[#22326B] dark:bg-[#0A1130] dark:text-[#94A3B8]">
                        <th className="px-4 py-2 font-semibold sm:px-6">Marchandise</th>
                        <th className="px-3 py-2 text-right font-semibold">Prix unitaire (FC)</th>
                        <th className="px-3 py-2 text-center font-semibold">Quantité</th>
                        <th className="px-3 py-2 text-right font-semibold">Total (FC)</th>
                        <th className="px-4 py-2 text-right font-semibold sm:px-6">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
                      {cart.map((line) => {
                        const prod = productsMap.get(line.idProduit);
                        if (!prod) return null;
                        const effectivePrice = isPatron ? line.prixUnitaire : prod.prixVente;
                        const lineError = cartValidation.errorsByProduct.get(line.idProduit);
                        const lineTotal =
                          (Number.isFinite(effectivePrice) ? effectivePrice : 0) *
                          (Number.isFinite(line.quantite) ? line.quantite : 0);

                        return (
                          <tr
                            key={line.idProduit}
                            className={
                              lineError
                                ? 'bg-[#FEF2F2]/70 dark:bg-[#450A0A]/30'
                                : 'hover:bg-[#F4F7FC]/50 dark:hover:bg-[#132052]/40'
                            }
                          >
                            <td className="px-4 py-3 sm:px-6">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] font-bold text-[#0040CC] dark:text-[#38BDF8]">
                                  {prod.codeProduit}
                                </span>
                                <span className="font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                                  {prod.nom}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                                {prod.categorieNom} · {prod.uniteBase} · Stock :{' '}
                                <span className="font-mono tabular-nums">{prod.stock}</span>
                              </div>
                              {lineError && (
                                <div className="mt-1 text-[11px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                                  {lineError}
                                </div>
                              )}
                            </td>

                            <td className="px-3 py-3 text-right">
                              {isPatron ? (
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  aria-label={`Prix unitaire de ${prod.nom}`}
                                  value={line.prixUnitaire}
                                  onChange={(e) =>
                                    updateCartLinePrice(line.idProduit, Number(e.target.value))
                                  }
                                  className="ml-auto w-28 rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums text-[#070B2E] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                                />
                              ) : (
                                <span className="inline-flex items-center justify-end gap-1 font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                                  {formatMoney(prod.prixVente, currency)}
                                  <Lock className="h-3 w-3 text-[#64748B] dark:text-[#94A3B8]" />
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3">
                              <div className="mx-auto flex w-fit items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Diminuer la quantité de ${prod.nom}`}
                                  onClick={() =>
                                    updateCartLineQty(line.idProduit, Math.max(1, line.quantite - 1))
                                  }
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:bg-[#F4F7FC] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:hover:bg-[#1D2D6B] cursor-pointer"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  max={prod.stock}
                                  step="1"
                                  aria-label={`Quantité de ${prod.nom}`}
                                  value={line.quantite}
                                  onChange={(e) =>
                                    updateCartLineQty(line.idProduit, Number(e.target.value))
                                  }
                                  className={`w-16 rounded-lg border px-2 py-1 text-center font-mono text-xs font-bold tabular-nums focus:outline-none ${
                                    lineError
                                      ? 'border-[#DC2626] bg-white text-[#DC2626] dark:border-[#F87171] dark:bg-[#450A0A]/40 dark:text-[#F87171]'
                                      : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] focus:border-[#0040CC] focus:bg-white dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]'
                                  }`}
                                />
                                <button
                                  type="button"
                                  aria-label={`Augmenter la quantité de ${prod.nom}`}
                                  disabled={line.quantite >= prod.stock}
                                  onClick={() =>
                                    updateCartLineQty(
                                      line.idProduit,
                                      Math.min(prod.stock, line.quantite + 1)
                                    )
                                  }
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:bg-[#F4F7FC] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:hover:bg-[#1D2D6B] cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                              {formatMoney(lineTotal, currency)}
                            </td>

                            <td className="px-4 py-3 text-right sm:px-6">
                              <button
                                type="button"
                                aria-label={`Retirer ${prod.nom} du panier`}
                                onClick={() => removeCartLine(line.idProduit)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#52607A] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-[#94A3B8] dark:hover:bg-[#450A0A]/50 dark:hover:text-[#F87171] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Cash-only payment footer with automatic change / debt tracking */}
          <div className="space-y-4 rounded-b-2xl border-t border-[#DCE4F0] bg-[#F4F7FC] px-4 py-4 dark:border-[#22326B] dark:bg-[#132052] sm:px-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
              {/* Total due */}
              <div className="min-w-0 space-y-0.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52607A] dark:text-[#94A3B8]">
                  {cart.length > 0 ? 'Total à payer (FC) · Espèces' : 'Total estimé (FC) · Espèces'}
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                  {formatMoney(displayTotal, currency)}
                </div>
                <div className="text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                  {cart.length > 0 ? (
                    cartValidation.hasInvalidLine ? (
                      <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                        Corrigez les quantités dépassant le stock.
                      </span>
                    ) : matchedProduct ? (
                      <span className="font-medium text-[#B45309] dark:text-[#FBBF24]">
                        Cliquez sur « Ajouter au panier » pour inclure {matchedProduct.nom}.
                      </span>
                    ) : (
                      <span>
                        {cart.length} marchandise{cart.length > 1 ? 's' : ''} · {displayQtyCount} unité{displayQtyCount > 1 ? 's' : ''}
                      </span>
                    )
                  ) : (
                    <span>Paiement uniquement en espèces</span>
                  )}
                </div>
              </div>

              {/* Amount received input */}
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="sales-montant-recu"
                    className="text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]"
                  >
                    Montant reçu (FC)
                  </label>
                  {hasItemsReady && displayTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => setMontantRecu(String(Math.round(displayTotal)))}
                      className="text-[11px] font-semibold text-[#0040CC] transition-colors hover:underline dark:text-[#38BDF8] cursor-pointer"
                    >
                      Montant exact
                    </button>
                  )}
                </div>
                <input
                  id="sales-montant-recu"
                  type="number"
                  min="0"
                  step="any"
                  aria-label="Montant reçu (FC)"
                  value={montantRecu}
                  onChange={(e) => setMontantRecu(e.target.value)}
                  placeholder={displayTotal > 0 ? String(Math.round(displayTotal)) : '0'}
                  className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm font-bold tabular-nums text-[#070B2E] placeholder:font-normal placeholder:text-[#94A3B8] focus:outline-none dark:bg-[#0D163D] dark:text-[#F1F5F9] ${
                    isPartialPayment
                      ? 'border-[#F59E0B] focus:border-[#D97706]'
                      : 'border-[#DCE4F0] focus:border-[#0040CC] dark:border-[#22326B] dark:focus:border-[#38BDF8]'
                  }`}
                />
              </div>

              {/* Automatic change or remaining debt readout */}
              <div className="min-w-0 rounded-xl border border-[#DCE4F0] bg-white px-3.5 py-2.5 dark:border-[#22326B] dark:bg-[#0D163D]">
                {isPartialPayment ? (
                  <>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#B45309] dark:text-[#FBBF24]">
                      Reste à payer (dette)
                    </div>
                    <div className="font-mono text-lg font-extrabold tabular-nums text-[#DC2626] dark:text-[#F87171]">
                      {formatMoney(remainingDebt, currency)}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#15803D] dark:text-[#4ADE80]">
                      Monnaie à rendre
                    </div>
                    <div className="font-mono text-lg font-extrabold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                      {hasItemsReady && hasValidRecu ? formatMoney(changeDue, currency) : '—'}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Debt details revealed automatically when montant reçu < total */}
            {isPartialPayment && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 dark:border-[#78350F] dark:bg-[#451A03]/30">
                <div className="mb-3 text-xs font-bold text-[#92400E] dark:text-[#FCD34D]">
                  Le montant reçu est inférieur au total : le reste de{' '}
                  <span className="font-mono tabular-nums">
                    {formatMoney(remainingDebt, currency)}
                  </span>{' '}
                  sera enregistré comme dette.
                </div>

                {data.clients.length > 0 && (
                  <div className="mb-3">
                    <label
                      htmlFor="sales-debt-existing-client"
                      className="mb-1 block text-[11px] font-semibold text-[#78350F] dark:text-[#FDE68A]"
                    >
                      Client existant (optionnel)
                    </label>
                    <select
                      id="sales-debt-existing-client"
                      value={debtClientId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setDebtClientId(cid);
                        if (cid) {
                          const found = data.clients.find((c) => c.idClient === cid);
                          setDebtClientName(found?.nom ?? '');
                          setDebtClientPhone(found?.telephone ?? '');
                        } else {
                          setDebtClientName('');
                          setDebtClientPhone('');
                        }
                      }}
                      className="w-full rounded-lg border border-[#FCD34D] bg-white px-3 py-2 text-xs text-[#070B2E] focus:border-[#D97706] focus:outline-none dark:border-[#78350F] dark:bg-[#0D163D] dark:text-[#F1F5F9]"
                    >
                      <option value="">+ Nouveau client</option>
                      {data.clients.map((c) => (
                        <option key={c.idClient} value={c.idClient}>
                          {c.nom}
                          {c.telephone ? ` · ${c.telephone}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[#78350F] dark:text-[#FDE68A]">
                      Nom du client *
                    </span>
                    <input
                      type="text"
                      value={debtClientName}
                      disabled={Boolean(debtClientId)}
                      onChange={(e) => setDebtClientName(e.target.value)}
                      placeholder="Ex. Jean Mukendi"
                      className="w-full rounded-lg border border-[#FCD34D] bg-white px-3 py-2 text-xs text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#D97706] focus:outline-none disabled:opacity-70 dark:border-[#78350F] dark:bg-[#0D163D] dark:text-[#F1F5F9]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[#78350F] dark:text-[#FDE68A]">
                      Téléphone
                    </span>
                    <input
                      type="tel"
                      value={debtClientPhone}
                      disabled={Boolean(debtClientId)}
                      onChange={(e) => setDebtClientPhone(e.target.value)}
                      placeholder="+243 812 000 000"
                      className="w-full rounded-lg border border-[#FCD34D] bg-white px-3 py-2 text-xs text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#D97706] focus:outline-none disabled:opacity-70 dark:border-[#78350F] dark:bg-[#0D163D] dark:text-[#F1F5F9]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[#78350F] dark:text-[#FDE68A]">
                      Date limite *
                    </span>
                    <input
                      type="date"
                      value={debtDueDate}
                      onChange={(e) => setDebtDueDate(e.target.value)}
                      className="w-full rounded-lg border border-[#FCD34D] bg-white px-3 py-2 text-xs text-[#070B2E] focus:border-[#D97706] focus:outline-none dark:border-[#78350F] dark:bg-[#0D163D] dark:text-[#F1F5F9]"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                {!hasItemsReady
                  ? 'Ajoutez au moins une marchandise disponible en stock.'
                  : !hasValidRecu
                    ? 'Saisissez le montant reçu en espèces ou cliquez sur « Montant exact ».'
                    : isPartialPayment && !debtFieldsValid
                      ? 'Complétez le nom du client et la date limite pour enregistrer la dette.'
                      : 'La vente met à jour le stock et ouvre immédiatement le reçu à imprimer, télécharger ou partager.'}
              </p>

              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#DC2626] dark:hover:bg-[#B91C1C] cursor-pointer"
              >
                <Receipt className="h-4 w-4" />
                {submitting ? 'Enregistrement...' : 'Confirmer et générer le reçu'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main table: daily sales or toggleable date history */}
      <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE4F0] px-4 py-4 dark:border-[#22326B] lg:flex-row lg:items-center sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
              {viewMode === 'day'
                ? `Ventes du ${selectedDateLabel}${selectedDate === todayKey ? ' (Aujourd’hui)' : ''}`
                : `Historique des dates (${dateSummaries.length})`}
            </h2>
            <p className="mt-0.5 text-xs tabular-nums text-[#52607A] dark:text-[#94A3B8]">
              {viewMode === 'day'
                ? `${dayTotalSalesCount} vente${dayTotalSalesCount > 1 ? 's' : ''} enregistrée${dayTotalSalesCount > 1 ? 's' : ''} · ${selectedDayRows.length} ligne${selectedDayRows.length > 1 ? 's' : ''}`
                : 'Chaque jour ouvre un nouveau tableau. Cliquez sur une date pour afficher ses ventes.'}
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
                ? `Aucune vente enregistrée le ${selectedDateLabel}.`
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
                      Prix de vente
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Quantité</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Total
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold sm:px-6">
                      Reçu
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
                        {formatMoney(row.prixVente, currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                        {row.quantite}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                        {formatMoney(row.total, currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-6">
                        <button
                          type="button"
                          onClick={() => setActiveReceiptSaleId(row.idVente)}
                          aria-label={`Réimprimer le reçu de ${row.produitNom}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-2.5 py-1 text-[11px] font-semibold text-[#0040CC] transition-colors hover:border-[#0040CC] hover:bg-[#EFF6FF] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#38BDF8] dark:hover:border-[#38BDF8] cursor-pointer"
                        >
                          <Printer className="h-3 w-3" />
                          Reçu
                        </button>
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
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                      {formatMoney(filteredAmountTotal, currency)}
                    </td>
                    <td className="px-4 py-3 sm:px-6" />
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
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Ventes</th>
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
                        {d.nbVentes}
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
                    {historyTotalSalesCount}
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

      {/* Printable/downloadable/WhatsApp receipt modal */}
      {activeReceiptSaleId && (() => {
        const activeSale = data.ventes.find((v) => v.idVente === activeReceiptSaleId);
        if (!activeSale) return null;
        return (
          <ReceiptModal
            sale={activeSale}
            data={data}
            onClose={() => setActiveReceiptSaleId(null)}
            onNotify={onNotify}
          />
        );
      })()}
    </div>
  );
}
