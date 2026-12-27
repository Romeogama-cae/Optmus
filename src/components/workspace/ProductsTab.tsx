import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { ProduitView, WorkspaceBootstrap } from '../../types/optimus';
import { addMerchandise, deleteProduct, updateProduct, type ApiContext } from '../../lib/api';
import { formatMoney } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useProfileI18n } from '../../i18n/profile';
import type { WorkspaceTab } from './DashboardTab';

function previewProductCode(
  categoryName: string,
  existingProducts: ProduitView[]
): string {
  const cleaned = categoryName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  const prefix = cleaned.slice(0, 3).padEnd(3, 'X');
  const regex = new RegExp(`^${prefix}(\\d+)$`);
  let maxNum = 0;
  for (const p of existingProducts) {
    const match = regex.exec(p.codeProduit);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(2, '0')}`;
}

interface ProductsTabProps {
  data: WorkspaceBootstrap;
  ctx: ApiContext;
  readOnly: boolean;
  onUpdated: (next: WorkspaceBootstrap) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

export function ProductsTab({ data, ctx, readOnly, onUpdated, onNotify, onNavigate }: ProductsTabProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const isPatron = data.currentUser.role === 'patron';
  const currency = data.organisation.devise;

  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState('all');

  // Add merchandise drawer/modal
  const [showAdd, setShowAdd] = useState(false);
  const [nom, setNom] = useState('');
  const [idCat, setIdCat] = useState(data.categories[0]?.idCat ?? '');
  const [nouvelleCategorie, setNouvelleCategorie] = useState('');
  const [uniteBase, setUniteBase] = useState('unité');
  const [prixAchat, setPrixAchat] = useState('');
  const [seuilAlerte, setSeuilAlerte] = useState('5');
  const [quantite, setQuantite] = useState('10');
  const [submitting, setSubmitting] = useState(false);

  // Edit product modal
  const [editingProd, setEditingProd] = useState<ProduitView | null>(null);
  const [editNom, setEditNom] = useState('');
  const [editIdCat, setEditIdCat] = useState('');
  const [editNouvelleCategorie, setEditNouvelleCategorie] = useState('');
  const [editUniteBase, setEditUniteBase] = useState('');
  const [editSeuilAlerte, setEditSeuilAlerte] = useState('0');
  const [editPrixAchat, setEditPrixAchat] = useState('0');

  // Delete product confirmation modal
  const [deletingProd, setDeletingProd] = useState<ProduitView | null>(null);

  const initialStockByProduct = useMemo(() => {
    const earliest = new Map<string, { date: number; qty: number }>();
    for (const m of data.mouvements) {
      if (m.type !== 'entree_ajout' || m.quantite <= 0) continue;
      const ts = new Date(m.dateMvt).getTime();
      const prev = earliest.get(m.idProduit);
      if (!prev || ts < prev.date) {
        earliest.set(m.idProduit, { date: ts, qty: m.quantite });
      }
    }
    const result = new Map<string, number>();
    for (const p of data.produits) {
      result.set(p.idProduit, earliest.get(p.idProduit)?.qty ?? p.stock);
    }
    return result;
  }, [data.mouvements, data.produits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.produits
      .filter((p) => {
        if (filterCat !== 'all' && p.idCat !== filterCat) return false;
        if (
          q &&
          !p.nom.toLowerCase().includes(q) &&
          !p.codeProduit.toLowerCase().includes(q) &&
          !p.categorieNom.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        a.codeProduit.localeCompare(b.codeProduit, 'fr', {
          numeric: true,
          sensitivity: 'base',
        })
      );
  }, [data.produits, filterCat, query]);

  const grandTotalInitialValue = useMemo(() => {
    if (!isPatron) return 0;
    return filtered.reduce((sum, p) => {
      const initStock = initialStockByProduct.get(p.idProduit) ?? p.stock;
      return sum + initStock * (p.prixAchat ?? 0);
    }, 0);
  }, [filtered, initialStockByProduct, isPatron]);

  const modalQty = Number(quantite);
  const safeModalQty = Number.isFinite(modalQty) && modalQty > 0 ? modalQty : 0;
  const effectiveUnitPrice = prixAchat !== '' ? Math.max(0, Number(prixAchat) || 0) : 0;
  const modalTotal = safeModalQty * effectiveUnitPrice;

  const selectedCategoryName =
    nouvelleCategorie.trim() ||
    data.categories.find((c) => c.idCat === idCat)?.nom ||
    'GEN';
  const generatedCodePreview = useMemo(
    () => previewProductCode(selectedCategoryName, data.produits),
    [selectedCategoryName, data.produits]
  );

  const editInitStock = editingProd
    ? initialStockByProduct.get(editingProd.idProduit) ?? editingProd.stock
    : 0;
  const editTotalPreview = editInitStock * Math.max(0, Number(editPrixAchat) || 0);

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await addMerchandise(ctx, {
        mode: 'new',
        nom,
        idCat,
        nouvelleCategorie,
        uniteBase,
        prixAchat: prixAchat !== '' ? Number(prixAchat) : undefined,
        seuilAlerte: Number(seuilAlerte),
        quantite: Number(quantite),
      });
      onUpdated(result.workspace);
      onNotify(
        'success',
        `Marchandise enregistrée (${result.codeProduit}) · nouveau stock : ${result.nouveauStock}`
      );
      setShowAdd(false);
      setNom('');
      setNouvelleCategorie('');
      setPrixAchat('');
      setSeuilAlerte('5');
      setQuantite('10');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erreur lors de l’ajout.');
    } finally {
      setSubmitting(false);
    }
  }

  function openEditModal(p: ProduitView) {
    setEditingProd(p);
    setEditNom(p.nom);
    setEditIdCat(p.idCat);
    setEditNouvelleCategorie('');
    setEditUniteBase(p.uniteBase);
    setEditSeuilAlerte(String(p.seuilAlerte));
    setEditPrixAchat(String(p.prixAchat ?? 0));
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingProd) return;
    setSubmitting(true);
    try {
      const next = await updateProduct(ctx, editingProd.idProduit, {
        nom: editNom,
        idCat: editIdCat,
        nouvelleCategorie: editNouvelleCategorie,
        uniteBase: editUniteBase,
        seuilAlerte: Number(editSeuilAlerte),
        prixAchat: Number(editPrixAchat),
      });
      onUpdated(next);
      onNotify('success', `Marchandise ${editingProd.codeProduit} modifiée.`);
      setEditingProd(null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Modification impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingProd) return;
    setSubmitting(true);
    try {
      const next = await deleteProduct(ctx, deletingProd.idProduit);
      onUpdated(next);
      onNotify('success', `Marchandise ${deletingProd.codeProduit} supprimée.`);
      setDeletingProd(null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex min-w-0 items-center gap-3">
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
            {t.workspace.products}
          </h1>
        </div>

        {isPatron && (
          <button
            type="button"
            disabled={readOnly}
            onClick={() => {
              setIdCat(data.categories[0]?.idCat ?? '');
              setShowAdd(true);
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#000073] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {tp('ws.addProducts')}
          </button>
        )}
      </div>

      {/* Full-width filters banner */}
      <div className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-4 dark:border-[#22326B] dark:bg-[#0D163D] md:flex-row md:items-center">
        <div className="relative w-full min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52607A] dark:text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tp('ws.searchProductsPlaceholder')}
            className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] py-2.5 pl-9 pr-3 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8] dark:focus:bg-[#132052]"
          />
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center md:w-auto md:shrink-0">
          <select
            aria-label={tp('ws.filterByCategory')}
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2.5 text-xs font-medium text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] sm:w-56 [&>option]:text-[#070B2E] dark:[&>option]:bg-[#0D163D] dark:[&>option]:text-[#F1F5F9]"
          >
            <option value="all">{tp('dashboard.allCategories')}</option>
            {data.categories.map((c) => (
              <option key={c.idCat} value={c.idCat}>
                {c.nom}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Product ledger table */}
      <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#52607A] dark:text-[#94A3B8]">
            Aucun produit ne correspond à votre filtre.
          </div>
        ) : (
          <div className="w-full overflow-x-auto touch-pan-x">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#0040CC] bg-[#0040CC] text-white dark:border-[#1338A8] dark:bg-[#1338A8]">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold sm:px-6">Référence</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Nom de la marchandise</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Catégorie</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Unité de vente</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Seuil d’alerte</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Stock initial</th>
                  {isPatron && (
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Prix initial</th>
                  )}
                  {isPatron && (
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Total</th>
                  )}
                  {isPatron && (
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">
                      Modifier
                    </th>
                  )}
                  {isPatron && (
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold sm:px-6">
                      Supprimer
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
                {filtered.map((p) => {
                  const initStock = initialStockByProduct.get(p.idProduit) ?? p.stock;
                  const prixInitial = p.prixAchat ?? 0;
                  const totalInitial = initStock * prixInitial;
                  return (
                    <tr
                      key={p.idProduit}
                      className="hover:bg-[#F4F7FC]/60 dark:hover:bg-[#132052]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-medium text-[#0040CC] dark:text-[#38BDF8] sm:px-6">
                        {p.codeProduit}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="whitespace-nowrap font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                          {p.nom}
                        </div>
                        {p.conditionnements.length > 0 && (
                          <div className="mt-0.5 whitespace-nowrap text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                            {p.conditionnements.map((c) => `${c.nom} (×${c.facteur})`).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#52607A] dark:text-[#94A3B8]">
                        {p.categorieNom}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#070B2E] dark:text-[#F1F5F9]">
                        {p.uniteBase}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#FF8800]">
                        {p.seuilAlerte}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                        {initStock}
                      </td>
                      {isPatron && (
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                          {formatMoney(prixInitial, currency)}
                        </td>
                      )}
                      {isPatron && (
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                          {formatMoney(totalInitial, currency)}
                        </td>
                      )}
                      {isPatron && (
                        <td className="whitespace-nowrap px-3 py-3.5 text-center">
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => openEditModal(p)}
                            aria-label={`Modifier ${p.nom}`}
                            title={`Modifier ${p.nom}`}
                            className="inline-flex items-center justify-center p-1 text-[#0040CC] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#60A5FA] cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                      {isPatron && (
                        <td className="whitespace-nowrap px-3 py-3.5 text-center sm:px-6">
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => setDeletingProd(p)}
                            aria-label={`Supprimer ${p.nom}`}
                            title={`Supprimer ${p.nom}`}
                            className="inline-flex items-center justify-center p-1 text-[#DC2626] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#F87171] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              {isPatron && (
                <tfoot>
                  <tr className="border-t border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9]">
                    <td
                      colSpan={7}
                      className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold sm:px-6"
                    >
                      Total général ({filtered.length} marchandise{filtered.length > 1 ? 's' : ''})
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                      {formatMoney(grandTotalInitialValue, currency)}
                    </td>
                    <td />
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      {/* Add Merchandise Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020638]/60 p-4 backdrop-blur-xs dark:bg-black/75">
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-2xl dark:border-[#1D5BFF]/40 dark:bg-[#0D163D]">
            <div className="flex shrink-0 items-center justify-between gap-4 bg-[#0040CC] px-6 py-4 dark:bg-[#1D5BFF]">
              <h2 className="font-display text-xl font-bold text-white">
                Ajouter des marchandises
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1.5 text-white/90 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 overflow-y-auto p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <span className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                      Référence (générée automatiquement · 5 caractères)
                    </span>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={generatedCodePreview}
                      className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#0040CC] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#38BDF8]"
                    />
                  </div>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9] sm:col-span-2">
                    Nom de la marchandise
                    <input
                      type="text"
                      required
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      placeholder="Ex. Farine de maïs 2 kg"
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Catégorie
                    <select
                      value={idCat}
                      onChange={(e) => setIdCat(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] [&>option]:text-[#070B2E] dark:[&>option]:bg-[#0D163D] dark:[&>option]:text-[#F1F5F9]"
                    >
                      {data.categories.map((c) => (
                        <option key={c.idCat} value={c.idCat}>
                          {c.nom}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Ou nouvelle catégorie
                    <input
                      type="text"
                      value={nouvelleCategorie}
                      onChange={(e) => setNouvelleCategorie(e.target.value)}
                      placeholder="Optionnel"
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Unité de vente
                    <input
                      type="text"
                      required
                      value={uniteBase}
                      onChange={(e) => setUniteBase(e.target.value)}
                      placeholder="sac, bouteille, pièce..."
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Seuil d’alerte
                    <input
                      type="number"
                      min="0"
                      required
                      value={seuilAlerte}
                      onChange={(e) => setSeuilAlerte(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm font-semibold text-[#FF8800] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#FF8800] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Stock initial
                    <input
                      type="number"
                      min="1"
                      required
                      value={quantite}
                      onChange={(e) => setQuantite(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Prix initial ({currency})
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={prixAchat}
                      onChange={(e) => setPrixAchat(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                    />
                  </label>
                  <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-4 py-2.5 dark:border-[#22326B] dark:bg-[#132052]">
                    <span className="text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                      Total
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                      {formatMoney(modalTotal, currency)}
                    </span>
                  </div>
                </div>

              <div className="flex justify-end gap-3 border-t border-[#DCE4F0] pt-4 dark:border-[#22326B]">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#000073] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Enregistrement...' : 'Enregistrer la marchandise'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit product modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020638]/60 p-4 backdrop-blur-xs dark:bg-black/75">
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-2xl dark:border-[#1D5BFF]/40 dark:bg-[#0D163D]">
            <div className="flex shrink-0 items-center justify-between gap-4 bg-[#0040CC] px-6 py-4 dark:bg-[#1D5BFF]">
              <h2 className="font-display text-xl font-bold text-white">
                Modifier la marchandise
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingProd(null)}
                className="rounded-lg p-1.5 text-white/90 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 overflow-y-auto p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <span className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Référence
                  </span>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={editingProd.codeProduit}
                    className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#0040CC] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#38BDF8]"
                  />
                </div>
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9] sm:col-span-2">
                  Nom de la marchandise
                  <input
                    type="text"
                    required
                    value={editNom}
                    onChange={(e) => setEditNom(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                  />
                </label>
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Catégorie
                  <select
                    value={editIdCat}
                    onChange={(e) => setEditIdCat(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] [&>option]:text-[#070B2E] dark:[&>option]:bg-[#0D163D] dark:[&>option]:text-[#F1F5F9]"
                  >
                    {data.categories.map((c) => (
                      <option key={c.idCat} value={c.idCat}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Ou nouvelle catégorie
                  <input
                    type="text"
                    value={editNouvelleCategorie}
                    onChange={(e) => setEditNouvelleCategorie(e.target.value)}
                    placeholder="Optionnel"
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]"
                  />
                </label>
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Unité de vente
                  <input
                    type="text"
                    required
                    value={editUniteBase}
                    onChange={(e) => setEditUniteBase(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                  />
                </label>
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Seuil d’alerte
                  <input
                    type="number"
                    min="0"
                    required
                    value={editSeuilAlerte}
                    onChange={(e) => setEditSeuilAlerte(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm font-semibold text-[#FF8800] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#FF8800] dark:focus:border-[#38BDF8]"
                  />
                </label>
                <div>
                  <span className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                    Stock initial
                  </span>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={editInitStock}
                    className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-sm text-[#52607A] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#94A3B8]"
                  />
                </div>
                <label className="block text-xs font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                  Prix initial ({currency})
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={editPrixAchat}
                    onChange={(e) => setEditPrixAchat(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono text-sm text-[#070B2E] focus:border-[#0040CC] focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                  />
                </label>
                <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-4 py-2.5 dark:border-[#22326B] dark:bg-[#132052]">
                  <span className="text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                    Total
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                    {formatMoney(editTotalPreview, currency)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#DCE4F0] pt-4 dark:border-[#22326B]">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
                  className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#000073] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete product confirmation modal */}
      {deletingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020638]/60 p-4 backdrop-blur-xs dark:bg-black/75">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE4F0] bg-white p-6 shadow-2xl dark:border-[#22326B] dark:bg-[#0D163D]">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE4F0] pb-3 dark:border-[#22326B]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                  Supprimer la marchandise
                </h2>
                <p className="mt-0.5 font-mono text-xs text-[#0040CC] dark:text-[#38BDF8]">
                  {deletingProd.codeProduit} · {deletingProd.nom}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setDeletingProd(null)}
                className="rounded-lg p-1 text-[#52607A] hover:bg-[#F4F7FC] dark:text-[#94A3B8] dark:hover:bg-[#132052]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm text-[#52607A] dark:text-[#94A3B8]">
              Voulez-vous vraiment retirer <strong className="text-[#070B2E] dark:text-[#F1F5F9]">{deletingProd.nom}</strong> de la liste des marchandises ? L’historique des ventes passées restera conservé.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDeletingProd(null)}
                className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteConfirm()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {submitting ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
