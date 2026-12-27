import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Search, SlidersHorizontal } from 'lucide-react';
import type { WorkspaceBootstrap } from '../../types/optimus';
import type { ApiContext } from '../../lib/api';
import { formatMoney } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useProfileI18n } from '../../i18n/profile';
import type { WorkspaceTab } from './DashboardTab';

interface InventoryTabProps {
  data: WorkspaceBootstrap;
  ctx: ApiContext;
  readOnly: boolean;
  onUpdated: (next: WorkspaceBootstrap) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

interface InventoryRow {
  idProduit: string;
  codeProduit: string;
  nom: string;
  categorieNom: string;
  uniteBase: string;
  seuilAlerte: number;
  stockInitial: number;
  achats: number;
  ventes: number;
  ajustements: number;
  stockFinal: number;
  cump: number;
  valeur: number;
  statut: 'rupture' | 'bas' | 'normal';
}

type StatusFilter = 'all' | 'normal' | 'bas' | 'rupture';

const STATUS_FILTER_META: Array<{
  id: StatusFilter;
  labelKey: string;
  dotClass: string;
}> = [
  { id: 'all', labelKey: 'inventory.all', dotClass: 'bg-[#0040CC] dark:bg-[#38BDF8]' },
  { id: 'normal', labelKey: 'inventory.normal', dotClass: 'bg-[#22C55E]' },
  { id: 'bas', labelKey: 'inventory.low', dotClass: 'bg-[#F59E0B]' },
  { id: 'rupture', labelKey: 'inventory.outOfStock', dotClass: 'bg-[#EF4444]' },
];

export function InventoryTab({ data, onNavigate }: InventoryTabProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const isPatron = data.currentUser.role === 'patron';
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filterOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [filterOpen]);

  const displayedProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.produits
      .filter((p) => {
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
  }, [data.produits, query]);

  const inventoryRows = useMemo<InventoryRow[]>(() => {
    const entryMovementsByProduct = new Map<string, Array<{ ts: number; order: number; qty: number }>>();
    const salesByProduct = new Map<string, number>();
    const adjustmentsByProduct = new Map<string, number>();

    data.mouvements.forEach((m, idx) => {
      if (m.type === 'entree_ajout' && m.quantite > 0) {
        const list = entryMovementsByProduct.get(m.idProduit) ?? [];
        list.push({ ts: new Date(m.dateMvt).getTime(), order: idx, qty: m.quantite });
        entryMovementsByProduct.set(m.idProduit, list);
      } else if (m.type === 'sortie_vente') {
        salesByProduct.set(m.idProduit, (salesByProduct.get(m.idProduit) ?? 0) + Math.abs(m.quantite));
      } else if (m.type === 'ajustement_inventaire' || m.type === 'correction') {
        adjustmentsByProduct.set(m.idProduit, (adjustmentsByProduct.get(m.idProduit) ?? 0) + m.quantite);
      }
    });

    const purchaseStatsByProduct = new Map<string, { qty: number; totalCost: number }>();
    if (isPatron) {
      for (const ajout of data.ajouts) {
        for (const line of ajout.lignesDetail) {
          const prev = purchaseStatsByProduct.get(line.idProduit) ?? { qty: 0, totalCost: 0 };
          prev.qty += line.quantite;
          prev.totalCost += line.quantite * line.prixAchat;
          purchaseStatsByProduct.set(line.idProduit, prev);
        }
      }
    }

    return displayedProducts.map((p) => {
      const entries = (entryMovementsByProduct.get(p.idProduit) ?? []).slice().sort((a, b) => {
        if (a.ts !== b.ts) return a.ts - b.ts;
        return b.order - a.order;
      });
      const ventes = salesByProduct.get(p.idProduit) ?? 0;
      const ajustements = adjustmentsByProduct.get(p.idProduit) ?? 0;
      const stockInitial = entries.length > 0 ? entries[0].qty : ventes === 0 && ajustements === 0 ? p.stock : 0;
      const achats = entries.length > 1 ? entries.slice(1).reduce((s, e) => s + e.qty, 0) : 0;
      const stockFinal = p.stock;

      const pStats = purchaseStatsByProduct.get(p.idProduit);
      const cump = isPatron
        ? pStats && pStats.qty > 0
          ? pStats.totalCost / pStats.qty
          : (p.prixAchat ?? 0)
        : 0;
      const valeur = isPatron ? Math.max(0, stockFinal) * cump : 0;

      const statut: InventoryRow['statut'] =
        stockFinal <= 0 ? 'rupture' : p.stockBas || stockFinal <= p.seuilAlerte ? 'bas' : 'normal';

      return {
        idProduit: p.idProduit,
        codeProduit: p.codeProduit,
        nom: p.nom,
        categorieNom: p.categorieNom,
        uniteBase: p.uniteBase,
        seuilAlerte: p.seuilAlerte,
        stockInitial,
        achats,
        ventes,
        ajustements,
        stockFinal,
        cump,
        valeur,
        statut,
      };
    });
  }, [data.ajouts, data.mouvements, displayedProducts, isPatron]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'all') return inventoryRows;
    return inventoryRows.filter((r) => r.statut === statusFilter);
  }, [inventoryRows, statusFilter]);

  const statusCounts = useMemo(
    () => ({
      all: inventoryRows.length,
      normal: inventoryRows.filter((r) => r.statut === 'normal').length,
      bas: inventoryRows.filter((r) => r.statut === 'bas').length,
      rupture: inventoryRows.filter((r) => r.statut === 'rupture').length,
    }),
    [inventoryRows]
  );

  const statusFilterOptions = STATUS_FILTER_META.map((opt) => ({
    ...opt,
    label: tp(opt.labelKey),
  }));

  const activeFilterOption =
    statusFilterOptions.find((opt) => opt.id === statusFilter) ?? statusFilterOptions[0];

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        stockInitial: acc.stockInitial + r.stockInitial,
        achats: acc.achats + r.achats,
        ventes: acc.ventes + r.ventes,
        stockFinal: acc.stockFinal + r.stockFinal,
        valeur: acc.valeur + r.valeur,
      }),
      { stockInitial: 0, achats: 0, ventes: 0, stockFinal: 0, valeur: 0 }
    );
  }, [filteredRows]);

  return (
    <div className="space-y-6">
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
          {t.workspace.inventory}
        </h1>
      </div>

      {/* Search banner */}
      <div className="w-full min-w-0 rounded-2xl border border-[#DCE4F0] bg-white p-4 dark:border-[#22326B] dark:bg-[#0D163D]">
        <div className="relative w-full min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52607A] dark:text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tp('inventory.searchPlaceholder')}
            className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] py-2.5 pl-9 pr-3 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8] dark:focus:bg-[#132052]"
          />
        </div>
      </div>

      {/* Filter icon menu between search banner and inventory table */}
      <div className="flex items-center justify-end gap-2">
        {statusFilter !== 'all' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE4F0] bg-white px-3 py-1 text-xs font-medium text-[#070B2E] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9]">
            <span className={`h-2 w-2 rounded-full ${activeFilterOption.dotClass}`} />
            {activeFilterOption.label} ({statusCounts[statusFilter]})
          </span>
        )}
        <div ref={filterMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-label={tp('inventory.filterByStatus')}
            aria-expanded={filterOpen}
            title={tp('inventory.filterByStatus')}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              filterOpen || statusFilter !== 'all'
                ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                : 'border-[#DCE4F0] bg-white text-[#52607A] hover:border-[#0040CC] hover:text-[#0040CC] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#94A3B8] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          {filterOpen && (
            <div
              role="menu"
              aria-label={tp('inventory.filterMenuAria')}
              className="absolute right-0 top-12 z-30 w-56 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white p-1.5 shadow-lg dark:border-[#22326B] dark:bg-[#0D163D]"
            >
              {statusFilterOptions.map((opt) => {
                const selected = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStatusFilter(opt.id);
                      setFilterOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]'
                        : 'text-[#070B2E] hover:bg-[#F4F7FC] dark:text-[#F1F5F9] dark:hover:bg-[#132052]/60'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} />
                      <span>{opt.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                      {statusCounts[opt.id]}
                      {selected && <Check className="h-3.5 w-3.5 text-[#0040CC] dark:text-[#38BDF8]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Tableau d'inventaire complet */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
        <div className="flex flex-col justify-between gap-2 border-b border-[#DCE4F0] px-6 py-4 dark:border-[#22326B] sm:flex-row sm:items-center">
          <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
            {tp('inventory.tableTitle')} ({filteredRows.length})
          </h2>
          {isPatron && (
            <div className="text-right">
              <span className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                {tp('inventory.totalValue')} :{' '}
              </span>
              <span className="font-mono text-sm font-bold text-[#000073] dark:text-[#38BDF8] tabular-nums">
                {formatMoney(totals.valeur, data.organisation.devise)}
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto touch-pan-x">
          <table className="w-full min-w-[1060px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE4F0] bg-[#F4F7FC] text-[#52607A] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#94A3B8]">
                <th className="whitespace-nowrap px-4 py-2.5 font-medium">{tp('inventory.colRef')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 font-medium">{tp('inventory.colName')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 font-medium">{tp('inventory.colCategory')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 font-medium">{tp('inventory.colUnits')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colAlertThreshold')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colInitialStock')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colPurchases')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colSales')}</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colFinalStock')}</th>
                {isPatron && (
                  <>
                    <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colCump')}</th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{tp('inventory.colValue')}</th>
                  </>
                )}
                <th className="whitespace-nowrap px-4 py-2.5 text-center font-medium">{tp('inventory.colStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={isPatron ? 12 : 10}
                    className="px-6 py-10 text-center text-sm text-[#52607A] dark:text-[#94A3B8]"
                  >
                    {statusFilter === 'rupture'
                      ? tp('inventory.emptyOut')
                      : statusFilter === 'bas'
                        ? tp('inventory.emptyLow')
                        : statusFilter === 'normal'
                          ? tp('inventory.emptyNormal')
                          : tp('inventory.emptyAll')}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.idProduit}
                    className={
                      row.statut === 'rupture'
                        ? 'bg-[#FEF2F2]/60 hover:bg-[#FEE2E2]/60 dark:bg-[#450A0A]/30 dark:hover:bg-[#7F1D1D]/30'
                        : row.statut === 'bas'
                          ? 'bg-[#FFFBEB]/70 hover:bg-[#FEF3C7]/70 dark:bg-[#451A03]/35 dark:hover:bg-[#78350F]/35'
                          : 'hover:bg-[#F4F7FC]/60 dark:hover:bg-[#132052]/60'
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-[#0040CC] dark:text-[#38BDF8]">
                      {row.codeProduit}
                    </td>
                    <td className="px-3 py-3 font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                      {row.nom}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[#52607A] dark:text-[#94A3B8]">
                      {row.categorieNom}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[#52607A] dark:text-[#94A3B8]">
                      {row.uniteBase}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                      {row.seuilAlerte}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                      {row.stockInitial}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                      {row.achats > 0 ? `+${row.achats}` : row.achats}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                      {row.ventes > 0 ? `-${row.ventes}` : row.ventes}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                      <div>{row.stockFinal}</div>
                      {row.ajustements !== 0 && (
                        <div className="text-[10px] font-normal text-[#52607A] dark:text-[#94A3B8]">
                          {tp('ws.adjShort')} {row.ajustements > 0 ? `+${row.ajustements}` : row.ajustements}
                        </div>
                      )}
                    </td>
                    {isPatron && (
                      <>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                          {formatMoney(row.cump, data.organisation.devise)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                          {formatMoney(row.valeur, data.organisation.devise)}
                        </td>
                      </>
                    )}
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      {row.statut === 'rupture' ? (
                        <span className="inline-flex items-center rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#DC2626] dark:bg-[#450A0A]/80 dark:text-[#FCA5A5]">
                          {tp('inventory.outOfStock')}
                        </span>
                      ) : row.statut === 'bas' ? (
                        <span className="inline-flex items-center rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309] dark:bg-[#451A03]/80 dark:text-[#FBBF24]">
                          {tp('inventory.low')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] dark:bg-[#052E16]/80 dark:text-[#4ADE80]">
                          {tp('inventory.normal')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#DCE4F0] bg-[#F4F7FC] font-semibold text-[#070B2E] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9]">
                  <td colSpan={5} className="px-4 py-3 text-xs">
                    {tp('ws.totalsLabel', { count: filteredRows.length })}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                    {totals.stockInitial}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                    {totals.achats > 0 ? `+${totals.achats}` : totals.achats}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                    {totals.ventes > 0 ? `-${totals.ventes}` : totals.ventes}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                    {totals.stockFinal}
                  </td>
                  {isPatron && (
                    <>
                      <td className="px-3 py-3 text-right font-mono text-[#52607A] dark:text-[#94A3B8]">
                        —
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[#000073] dark:text-[#38BDF8] tabular-nums">
                        {formatMoney(totals.valeur, data.organisation.devise)}
                      </td>
                    </>
                  )}
                  <td className="px-4 py-3" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
