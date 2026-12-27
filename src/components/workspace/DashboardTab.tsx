import { useMemo, useState } from 'react';
import { ArrowRight, AlertTriangle, Plus, ShoppingBag, ShoppingCart, HandCoins } from 'lucide-react';
import type { WorkspaceBootstrap } from '../../types/optimus';
import { formatDateOnly, formatMoney } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useProfileI18n } from '../../i18n/profile';

export type WorkspaceTab =
  | 'dashboard'
  | 'products'
  | 'sales'
  | 'purchases'
  | 'debts'
  | 'inventory'
  | 'assistant'
  | 'profile';

interface DashboardTabProps {
  data: WorkspaceBootstrap;
  readOnly: boolean;
  onNavigate: (tab: WorkspaceTab) => void;
}

interface PieSliceItem {
  id: string;
  label: string;
  sublabel: string;
  value: number;
  formattedValue: string;
  sharePct: number;
  color: string;
}

const CHART_COLORS = [
  '#0040CC', // Optimus Cobalt
  '#0EA5E9', // Sky Cyan
  '#16A34A', // Emerald
  '#F59E0B', // Amber
  '#DC2626', // Crimson
];

const DONUT_RADIUS = 56;
const DONUT_STROKE = 22;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function DonutChartCard({
  title,
  subtitle,
  items,
  centerValue,
  centerLabel,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction,
  headerAction,
}: {
  title: string;
  subtitle: string;
  items: PieSliceItem[];
  centerValue: string;
  centerLabel: string;
  emptyMessage: string;
  emptyActionLabel: string;
  onEmptyAction: () => void;
  headerAction?: React.ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const segments = useMemo(() => {
    const total = items.reduce((sum, item) => sum + item.value, 0);
    if (total <= 0) return [];
    let cumulativeFraction = 0;
    return items.map((item, idx) => {
      const fraction = item.value / total;
      const dashLength = fraction * DONUT_CIRCUMFERENCE;
      const dashOffset = -cumulativeFraction * DONUT_CIRCUMFERENCE;
      cumulativeFraction += fraction;
      return {
        ...item,
        idx,
        dashLength,
        dashOffset,
      };
    });
  }, [items]);

  const activeItem = activeIndex !== null && items[activeIndex] ? items[activeIndex] : null;

  return (
    <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-[#DCE4F0] bg-[#EFF4FF] px-4 py-4 dark:border-[#22326B] dark:bg-[#132052] sm:px-6">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">{subtitle}</p>
        </div>
        {headerAction}
      </div>

      {items.length === 0 || segments.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <p className="text-sm text-[#52607A] dark:text-[#94A3B8]">{emptyMessage}</p>
          <button
            type="button"
            onClick={onEmptyAction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#000073] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {emptyActionLabel}
          </button>
        </div>
      ) : (
        <div className="flex w-full flex-1 flex-col items-center gap-6 p-4 sm:flex-row sm:items-center sm:gap-10 sm:p-6 lg:px-8">
          {/* Donut SVG */}
          <div className="relative h-40 w-40 shrink-0 sm:h-44 sm:w-44">
            <svg
              viewBox="0 0 160 160"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={title}
            >
              <circle
                cx="80"
                cy="80"
                r={DONUT_RADIUS}
                fill="none"
                stroke="currentColor"
                strokeWidth={DONUT_STROKE}
                className="text-[#E8EEF8] dark:text-[#162354]"
              />
              {segments.map((seg) => {
                const isSelected = activeIndex === seg.idx;
                const isDimmed = activeIndex !== null && !isSelected;
                return (
                  <circle
                    key={seg.id}
                    cx="80"
                    cy="80"
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isSelected ? DONUT_STROKE + 4 : DONUT_STROKE}
                    strokeDasharray={`${
                      segments.length === 1
                        ? DONUT_CIRCUMFERENCE
                        : Math.max(seg.dashLength - 1.5, 0.5)
                    } ${DONUT_CIRCUMFERENCE}`}
                    strokeDashoffset={seg.dashOffset}
                    opacity={isDimmed ? 0.35 : 1}
                    className="cursor-pointer transition-opacity duration-150"
                    onMouseEnter={() => setActiveIndex(seg.idx)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onClick={() =>
                      setActiveIndex((curr) => (curr === seg.idx ? null : seg.idx))
                    }
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span className="max-w-full truncate font-mono text-xs font-bold tabular-nums text-[#070B2E] dark:text-[#F1F5F9] sm:text-sm">
                {activeItem ? activeItem.formattedValue : centerValue}
              </span>
              <span className="mt-0.5 max-w-full truncate text-[10px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                {activeItem ? `${activeItem.sharePct.toFixed(1)} %` : centerLabel}
              </span>
            </div>
          </div>

          {/* Interactive Legend (strictly max 5 rows) */}
          <div className="w-full min-w-0 flex-1 divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
            {items.map((item, idx) => {
              const isSelected = activeIndex === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onClick={() => setActiveIndex((curr) => (curr === idx ? null : idx))}
                  className={`flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F4F7FC] dark:bg-[#132052]/70' : 'hover:bg-[#F4F7FC]/60 dark:hover:bg-[#132052]/40'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                        {item.label}
                      </div>
                      <div className="truncate text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                        {item.sublabel}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
                      {item.formattedValue}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                      {item.sharePct.toFixed(1)} %
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface BarChartItem {
  id: string;
  shortLabel: string;
  fullLabel: string;
  sublabel: string;
  value: number;
  formattedValue: string;
  compactValue: string;
  heightPct: number;
}

function formatCompactAmount(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace('.', ',')} M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1).replace('.', ',')} k`;
  }
  return String(Math.round(value));
}

function formatShortDayLabel(dateKey: string): string {
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(parsed);
}

function BarChartCard({
  title,
  subtitle,
  items,
  totalFormatted,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction,
}: {
  title: string;
  subtitle: string;
  items: BarChartItem[];
  totalFormatted: string;
  emptyMessage: string;
  emptyActionLabel: string;
  onEmptyAction: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeItem = activeIndex !== null && items[activeIndex] ? items[activeIndex] : null;

  return (
    <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
      <div className="flex w-full flex-wrap items-start justify-between gap-3 border-b border-[#DCE4F0] bg-[#EFF4FF] px-4 py-4 dark:border-[#22326B] dark:bg-[#132052] sm:px-6">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">{subtitle}</p>
        </div>
        {items.length > 0 && (
          <div className="shrink-0 text-right">
            <div className="font-mono text-xs font-bold tabular-nums text-[#070B2E] dark:text-[#F1F5F9]">
              {activeItem ? activeItem.formattedValue : totalFormatted}
            </div>
            <div className="mt-0.5 text-[11px] text-[#52607A] dark:text-[#94A3B8]">
              {activeItem
                ? `${activeItem.fullLabel} · ${activeItem.sublabel}`
                : `Cumul top ${items.length} date${items.length > 1 ? 's' : ''}`}
            </div>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <p className="text-sm text-[#52607A] dark:text-[#94A3B8]">{emptyMessage}</p>
          <button
            type="button"
            onClick={onEmptyAction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#000073] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {emptyActionLabel}
          </button>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-end p-4 sm:p-6">
          <div className="relative pt-6">
            {/* Subtle horizontal reference lines */}
            <div
              className="pointer-events-none absolute inset-x-0 top-6 bottom-12 flex flex-col justify-between"
              aria-hidden="true"
            >
              <div className="border-t border-dashed border-[#DCE4F0] dark:border-[#22326B]" />
              <div className="border-t border-dashed border-[#DCE4F0] dark:border-[#22326B]" />
              <div className="border-t border-[#DCE4F0] dark:border-[#22326B]" />
            </div>

            <div className="relative flex h-56 w-full items-end justify-around gap-3 sm:gap-6">
              {items.map((item, idx) => {
                const isSelected = activeIndex === idx;
                const isDimmed = activeIndex !== null && !isSelected;
                const barColor =
                  isSelected || idx === 0
                    ? 'bg-[#0040CC] dark:bg-[#38BDF8]'
                    : 'bg-[#3B82F6]/75 dark:bg-[#1D5BFF]/80';

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`${item.fullLabel} : ${item.formattedValue} (${item.sublabel})`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onClick={() => setActiveIndex((curr) => (curr === idx ? null : idx))}
                    className={`group flex h-full min-w-0 flex-1 flex-col items-center justify-end transition-opacity duration-150 cursor-pointer ${
                      isDimmed ? 'opacity-45' : 'opacity-100'
                    }`}
                  >
                    <span className="mb-1.5 max-w-full truncate font-mono text-[10px] font-semibold tabular-nums text-[#070B2E] dark:text-[#F1F5F9] sm:text-[11px]">
                      {item.compactValue}
                    </span>
                    <div className="flex w-full max-w-[96px] flex-1 items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-200 ${barColor}`}
                        style={{ height: `${Math.max(item.heightPct, 6)}%` }}
                      />
                    </div>
                    <div className="mt-2.5 h-10 w-full min-w-0 text-center">
                      <div className="truncate text-[11px] font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                        {item.shortLabel}
                      </div>
                      <div className="truncate text-[10px] tabular-nums text-[#52607A] dark:text-[#94A3B8]">
                        {item.sublabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardTab({ data, readOnly, onNavigate }: DashboardTabProps) {
  const { t } = useI18n();
  const { tp } = useProfileI18n();
  const isPatron = data.currentUser.role === 'patron';
  const currency = data.organisation.devise;
  const lowStockItems = data.produits.filter((p) => p.actif && p.stockBas);
  const overdueDebts = data.dettes.filter((d) => d.enRetard);
  const [productMetric, setProductMetric] = useState<'revenue' | 'quantity'>('revenue');

  // Top 5 best sales dates (aggregated by calendar day, sorted by daily total desc)
  const topSalesByDate = useMemo(() => {
    const byDate = new Map<string, { dateKey: string; total: number; count: number; sampleIso: string }>();
    for (const v of data.ventes) {
      if (v.total <= 0) continue;
      const dateKey = v.dateVente.slice(0, 10);
      const curr = byDate.get(dateKey) ?? {
        dateKey,
        total: 0,
        count: 0,
        sampleIso: v.dateVente,
      };
      curr.total += v.total;
      curr.count += 1;
      byDate.set(dateKey, curr);
    }

    const sorted = Array.from(byDate.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const maxVal = sorted.reduce((max, item) => Math.max(max, item.total), 0);
    const total = sorted.reduce((sum, item) => sum + item.total, 0);

    const items: BarChartItem[] = sorted.map((entry) => ({
      id: entry.dateKey,
      shortLabel: formatShortDayLabel(entry.dateKey),
      fullLabel: formatDateOnly(entry.sampleIso),
      sublabel: `${entry.count} vente${entry.count > 1 ? 's' : ''}`,
      value: entry.total,
      formattedValue: formatMoney(entry.total, currency),
      compactValue: formatCompactAmount(entry.total),
      heightPct: maxVal > 0 ? (entry.total / maxVal) * 100 : 0,
    }));

    return { items, total };
  }, [data.ventes, currency]);

  // Top 5 best-selling products strictly matched to workspace products
  const topProductsData = useMemo(() => {
    const productMap = new Map(data.produits.map((p) => [p.idProduit, p]));
    const stats = new Map<
      string,
      { id: string; nom: string; code: string; unite: string; quantite: number; revenue: number }
    >();

    for (const vente of data.ventes) {
      for (const ligne of vente.lignesDetail) {
        const prod = productMap.get(ligne.idProduit);
        const curr = stats.get(ligne.idProduit) ?? {
          id: ligne.idProduit,
          nom: prod?.nom ?? ligne.produitNom,
          code: prod?.codeProduit ?? ligne.codeProduit,
          unite: prod?.uniteBase ?? ligne.uniteBase,
          quantite: 0,
          revenue: 0,
        };
        curr.quantite += ligne.quantite;
        curr.revenue += ligne.quantite * ligne.prixUnitaire;
        stats.set(ligne.idProduit, curr);
      }
    }

    const sorted = Array.from(stats.values())
      .filter((item) => (productMetric === 'revenue' ? item.revenue > 0 : item.quantite > 0))
      .sort((a, b) =>
        productMetric === 'revenue' ? b.revenue - a.revenue : b.quantite - a.quantite
      )
      .slice(0, 5);

    const total = sorted.reduce(
      (sum, item) => sum + (productMetric === 'revenue' ? item.revenue : item.quantite),
      0
    );

    const items: PieSliceItem[] = sorted.map((item, idx) => {
      const val = productMetric === 'revenue' ? item.revenue : item.quantite;
      return {
        id: item.id,
        label: item.nom,
        sublabel:
          productMetric === 'revenue'
            ? `${item.code} · ${item.quantite} ${item.unite}`
            : `${item.code} · ${formatMoney(item.revenue, currency)}`,
        value: val,
        formattedValue:
          productMetric === 'revenue'
            ? formatMoney(item.revenue, currency)
            : `${item.quantite} ${item.unite}`,
        sharePct: total > 0 ? (val / total) * 100 : 0,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      };
    });

    return { items, total };
  }, [data.produits, data.ventes, productMetric, currency]);

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Top container: header & KPI strip (full width aligned with banners) */}
      <div className="w-full min-w-0 space-y-6 px-4 pt-6 sm:space-y-8 sm:px-6 sm:pt-8">
      {/* Header row & quick actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#0040CC] dark:text-[#38BDF8]">
            {tp('dashboard.todaySummary')} · {data.organisation.nom}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#070B2E] dark:text-[#F1F5F9] sm:text-3xl">
            {t.workspace.dashboard}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isPatron && (
            <>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {tp('dashboard.addProduct')}
              </button>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onNavigate('purchases')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF8800] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E07600] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                {tp('dashboard.newPurchase')}
              </button>
            </>
          )}
          <button
            type="button"
            disabled={readOnly}
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#000073] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0040CC] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {tp('dashboard.newSale')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('debts')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HandCoins className="h-3.5 w-3.5" />
            {t.workspace.debts}
          </button>
        </div>
      </div>

      {/* KPI Strip — 2×2 on mobile/tablet, 4-column single row on desktop */}
      <div className="grid min-w-0 grid-cols-2 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D] lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('sales')}
          className="min-w-0 border-r border-b border-[#DCE4F0] p-4 text-left transition-colors hover:bg-[#F4F7FC] dark:border-[#22326B] dark:hover:bg-[#132052]/60 sm:p-6 lg:border-b-0 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8] sm:text-xs">
            {tp('dashboard.salesToday')}
          </div>
          <div className="mt-1.5 truncate font-display text-xl font-bold tabular-nums text-[#070B2E] dark:text-[#F1F5F9] sm:mt-2 sm:text-2xl">
            {formatMoney(data.summary.ventesJourTotal, currency)}
          </div>
          <div className="mt-1 text-[11px] text-[#52607A] dark:text-[#94A3B8] tabular-nums sm:text-xs">
            {tp('dashboard.salesCount', { count: data.summary.ventesJourNombre })}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(isPatron ? 'sales' : 'inventory')}
          className="min-w-0 border-b border-[#DCE4F0] p-4 text-left transition-colors hover:bg-[#F4F7FC] dark:border-[#22326B] dark:hover:bg-[#132052]/60 sm:p-6 lg:border-r lg:border-b-0 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8] sm:text-xs">
            {isPatron ? tp('dashboard.marginToday') : tp('dashboard.stockValueSale')}
          </div>
          <div className="mt-1.5 truncate font-display text-xl font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8] sm:mt-2 sm:text-2xl">
            {isPatron
              ? formatMoney(data.summary.margeJour ?? 0, currency)
              : formatMoney(data.summary.valeurStockVente, currency)}
          </div>
          <div className="mt-1 text-[11px] text-[#52607A] dark:text-[#94A3B8] tabular-nums sm:text-xs">
            {isPatron
              ? data.summary.ventesJourNombre > 0 || (data.summary.margeJour ?? 0) !== 0
                ? tp('dashboard.marginRateCump', {
                    rate: (data.summary.tauxMargeJour ?? 0).toFixed(1),
                  })
                : tp('dashboard.marginRateEmpty')
              : tp('dashboard.marginsHidden')}
          </div>
        </button>

        <div className="min-w-0 border-r border-[#DCE4F0] p-4 dark:border-[#22326B] sm:p-6">
          <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8] sm:text-xs">
            {tp('dashboard.debtsToCollect')}
          </div>
          <div className="mt-1.5 truncate font-display text-xl font-bold tabular-nums text-[#070B2E] dark:text-[#F1F5F9] sm:mt-2 sm:text-2xl">
            {formatMoney(data.summary.dettesTotalReste, currency)}
          </div>
          <div
            className={`mt-1 text-[11px] tabular-nums sm:text-xs ${
              data.summary.dettesEnRetardCount > 0
                ? 'font-medium text-[#B45309] dark:text-[#FBBF24]'
                : 'text-[#52607A] dark:text-[#94A3B8]'
            }`}
          >
            {data.summary.dettesEnRetardCount > 0
              ? tp('dashboard.debtsOverdueSummary', {
                  count: data.summary.dettesEnRetardCount,
                  amount: formatMoney(data.summary.dettesEnRetardTotal, currency),
                })
              : tp('dashboard.noOverdueDebts')}
          </div>
        </div>

        <div className="min-w-0 p-4 sm:p-6">
          <div className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8] sm:text-xs">
            {tp('dashboard.productsBelowThreshold')}
          </div>
          <div
            className={`mt-1.5 font-display text-xl font-bold tabular-nums sm:mt-2 sm:text-2xl ${
              data.summary.produitsStockBas > 0
                ? 'text-[#0040CC] dark:text-[#38BDF8]'
                : 'text-[#15803D] dark:text-[#4ADE80]'
            }`}
          >
            {data.summary.produitsStockBas}
          </div>
          <div className="mt-1 text-[11px] text-[#52607A] dark:text-[#94A3B8] tabular-nums sm:text-xs">
            {tp('dashboard.outOfActive', { count: data.summary.produitsActifs })}
          </div>
        </div>
      </div>
      </div>

      {/* Full-width restock alert banner (Optimus blue) with rounded corners */}
      <div className="w-full min-w-0 px-4 sm:px-6">
        <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#0040CC]/35 bg-white dark:border-[#38BDF8]/30 dark:bg-[#0D163D]">
          <div className="w-full bg-[#0040CC] px-4 py-4 dark:bg-[#1338A8] sm:px-6">
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-white" />
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-white">
                    {tp('dashboard.restockAlerts')}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-white/85">
                    {lowStockItems.length === 0
                      ? tp('dashboard.noLowStock')
                      : tp('dashboard.lowStockCount', { count: lowStockItems.length })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0040CC] transition-colors hover:bg-[#EFF4FF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {tp('dashboard.viewStock')}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#52607A] dark:text-[#94A3B8] sm:px-6">
              {tp('dashboard.allAboveThreshold')}
            </div>
          ) : (
            <div className="w-full overflow-x-auto touch-pan-x">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE4F0] bg-[#EFF4FF] text-[#0033A3] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#93C5FD]">
                    <th className="px-4 py-2.5 font-semibold sm:px-6">{tp('dashboard.colCode')}</th>
                    <th className="px-4 py-2.5 font-semibold">{tp('dashboard.colProduct')}</th>
                    <th className="px-4 py-2.5 font-semibold">{tp('inventory.colCategory')}</th>
                    <th className="px-4 py-2.5 text-right font-semibold">{tp('dashboard.colCurrentStock')}</th>
                    <th className="px-4 py-2.5 text-right font-semibold sm:px-6">{tp('dashboard.colThreshold')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
                  {lowStockItems.map((p) => (
                    <tr
                      key={p.idProduit}
                      className="hover:bg-[#EFF4FF]/60 dark:hover:bg-[#132052]/60"
                    >
                      <td className="px-4 py-3 font-mono text-[#0040CC] dark:text-[#38BDF8] sm:px-6">
                        {p.codeProduit}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#070B2E] dark:text-[#F1F5F9]">
                        {p.nom}
                      </td>
                      <td className="px-4 py-3 text-[#52607A] dark:text-[#94A3B8]">
                        {p.categorieNom}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                        {p.stock} {p.uniteBase}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#52607A] dark:text-[#94A3B8] sm:px-6">
                        {p.seuilAlerte}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Bottom container: debts & charts (full width) */}
      <div className="w-full min-w-0 space-y-6 px-4 pb-6 sm:space-y-8 sm:px-6 sm:pb-8">

      {/* Overdue debts */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
        <div className="flex items-center justify-between gap-3 border-b border-[#DCE4F0] px-4 py-4 dark:border-[#22326B] sm:px-6">
          <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
            {tp('dashboard.overdueDebts')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('debts')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0040CC] hover:underline dark:text-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tp('dashboard.manageDebts')}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {overdueDebts.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-[#52607A] dark:text-[#94A3B8] sm:px-6">
            {tp('dashboard.noOverdueToday')}
          </div>
        ) : (
          <div className="divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
            {overdueDebts.map((d) => (
              <div
                key={d.idDette}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                    {d.clientNom}
                  </div>
                  <div className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">
                    {tp('dashboard.dueDatePrefix')} {formatDateOnly(d.dateLimite)} ·{' '}
                    {tp('dashboard.initialPrefix')} {formatMoney(d.montantInitial, currency)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#DC2626] dark:text-[#F87171]">
                    {formatMoney(d.reste, currency)}
                  </div>
                  <div className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
                    {tp('dashboard.overdueLabel')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom analytics: Top 5 best sales & Top 5 best-selling products (full-width banners) */}
      <section className="w-full min-w-0 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#070B2E] dark:text-[#F1F5F9]">
              {tp('dashboard.topSalesTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">
              {tp('dashboard.topSalesSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0040CC] hover:underline dark:text-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tp('dashboard.viewSales')}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex w-full min-w-0 flex-col gap-6">
          <BarChartCard
            title={tp('dashboard.bestSalesByDate')}
            subtitle={tp('dashboard.bestSalesByDateSub', { count: topSalesByDate.items.length || 0 })}
            items={topSalesByDate.items}
            totalFormatted={formatMoney(topSalesByDate.total, currency)}
            emptyMessage={tp('dashboard.noSalesChart')}
            emptyActionLabel={tp('dashboard.newSale')}
            onEmptyAction={() => onNavigate('sales')}
          />

          <DonutChartCard
            title={tp('dashboard.bestProducts')}
            subtitle={
              productMetric === 'revenue'
                ? tp('dashboard.bestProductsSubRevenue', { count: topProductsData.items.length || 0 })
                : tp('dashboard.bestProductsSubQty', { count: topProductsData.items.length || 0 })
            }
            items={topProductsData.items}
            centerValue={
              productMetric === 'revenue'
                ? formatMoney(topProductsData.total, currency)
                : `${topProductsData.total}`
            }
            centerLabel={
              productMetric === 'revenue'
                ? tp('dashboard.topProductsRevenue')
                : tp('dashboard.unitsSold')
            }
            emptyMessage={tp('dashboard.noProductsChart')}
            emptyActionLabel={tp('dashboard.newSale')}
            onEmptyAction={() => onNavigate('sales')}
            headerAction={
              <div className="inline-flex items-center gap-1 rounded-lg bg-[#F4F7FC] p-1 dark:bg-[#132052]">
                <button
                  type="button"
                  onClick={() => setProductMetric('revenue')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    productMetric === 'revenue'
                      ? 'bg-white text-[#070B2E] shadow-xs dark:bg-[#0D163D] dark:text-[#F1F5F9]'
                      : 'text-[#52607A] hover:text-[#070B2E] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Revenu
                </button>
                <button
                  type="button"
                  onClick={() => setProductMetric('quantity')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    productMetric === 'quantity'
                      ? 'bg-white text-[#070B2E] shadow-xs dark:bg-[#0D163D] dark:text-[#F1F5F9]'
                      : 'text-[#52607A] hover:text-[#070B2E] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Quantité
                </button>
              </div>
            }
          />
        </div>
      </section>
      </div>
    </div>
  );
}
