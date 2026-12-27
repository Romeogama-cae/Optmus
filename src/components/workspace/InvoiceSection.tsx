import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  MessageCircle,
  Printer,
  X,
} from 'lucide-react';
import type { PaymentMode, WorkspaceBootstrap } from '../../types/optimus';
import {
  getMockShopInfo,
  PROFILE_UPDATED_EVENT,
  type MockShopInfo,
} from '../../api/profile';
import { formatDateShort, formatMoney } from '../../lib/format';
import { useProfileI18n } from '../../i18n/profile';

interface InvoiceLine {
  key: string;
  codeProduit: string;
  produitNom: string;
  uniteBase: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
}

interface InvoiceSectionProps {
  data: WorkspaceBootstrap;
  selectedDate: string;
  selectedDateLabel: string;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

function isoToLocalDateKey(iso: string): string {
  if (!iso) return '';
  if (iso.length === 10) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageDataUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  return null;
}

function buildDefaultInvoiceNumber(dateKey: string): string {
  const clean = dateKey.replace(/-/g, '').slice(2);
  return `FAC-${clean || '000000'}-001`;
}

export function InvoiceSection({
  data,
  selectedDate,
  selectedDateLabel,
  onNotify,
}: InvoiceSectionProps) {
  const { tp } = useProfileI18n();
  const currency = data.organisation.devise;

  const [shop, setShop] = useState<MockShopInfo>(() =>
    getMockShopInfo(data.organisation.idOrg, data.organisation.nom)
  );

  useEffect(() => {
    const syncShop = () => {
      setShop(getMockShopInfo(data.organisation.idOrg, data.organisation.nom));
    };
    syncShop();
    window.addEventListener(PROFILE_UPDATED_EVENT, syncShop);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, syncShop);
  }, [data.organisation.idOrg, data.organisation.nom]);

  const productsMap = useMemo(
    () => new Map(data.produits.map((p) => [p.idProduit, p])),
    [data.produits]
  );

  const clientsById = useMemo(
    () => new Map(data.clients.map((c) => [c.idClient, c])),
    [data.clients]
  );

  const daySales = useMemo(
    () => data.ventes.filter((v) => isoToLocalDateKey(v.dateVente) === selectedDate),
    [data.ventes, selectedDate]
  );

  const recentSales = useMemo(() => {
    const sorted = [...data.ventes].sort((a, b) =>
      b.dateVente.localeCompare(a.dateVente)
    );
    return sorted.slice(0, 40);
  }, [data.ventes]);

  const [source, setSource] = useState<'day' | 'single'>('day');
  const [selectedSaleId, setSelectedSaleId] = useState<string>('');
  const [invoiceNumber, setInvoiceNumber] = useState(() =>
    buildDefaultInvoiceNumber(selectedDate)
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('especes');
  const [footerNote, setFooterNote] = useState(() => tp('invoice.defaultNote'));
  const [previewOpen, setPreviewOpen] = useState(false);

  // Sync default invoice number when date changes in "day" mode
  useEffect(() => {
    if (source === 'day') {
      setInvoiceNumber(buildDefaultInvoiceNumber(selectedDate));
    }
  }, [selectedDate, source]);

  // Keep selectedSaleId pointing to a valid sale
  useEffect(() => {
    if (source !== 'single') return;
    const targetPool = daySales.length > 0 ? daySales : recentSales;
    if (targetPool.length === 0) {
      setSelectedSaleId('');
      return;
    }
    const stillValid = targetPool.some((s) => s.idVente === selectedSaleId);
    if (!stillValid) {
      const first = targetPool[0];
      setSelectedSaleId(first.idVente);
      setInvoiceNumber(`FAC-${first.numero}`);
      if (first.clientNom && first.clientNom !== '—') {
        setCustomerName(first.clientNom);
      }
      const cli = first.idClient ? clientsById.get(first.idClient) : undefined;
      if (cli?.telephone) {
        setCustomerPhone(cli.telephone);
      }
    }
  }, [source, daySales, recentSales, selectedSaleId, clientsById]);

  const activeSale = useMemo(
    () => (source === 'single' ? data.ventes.find((v) => v.idVente === selectedSaleId) : undefined),
    [source, data.ventes, selectedSaleId]
  );

  const invoiceLines = useMemo<InvoiceLine[]>(() => {
    const list = source === 'day' ? daySales : activeSale ? [activeSale] : [];
    const lines: InvoiceLine[] = [];
    for (const v of list) {
      for (const l of v.lignesDetail) {
        const prod = productsMap.get(l.idProduit);
        lines.push({
          key: `${v.idVente}-${l.idLigne}`,
          codeProduit: prod?.codeProduit ?? l.codeProduit,
          produitNom: prod?.nom ?? l.produitNom,
          uniteBase: prod?.uniteBase ?? l.uniteBase,
          quantite: l.quantite,
          prixUnitaire: l.prixUnitaire,
          total: l.quantite * l.prixUnitaire,
        });
      }
    }
    return lines;
  }, [source, daySales, activeSale, productsMap]);

  const invoiceTotal = useMemo(
    () => invoiceLines.reduce((sum, l) => sum + l.total, 0),
    [invoiceLines]
  );
  const invoiceQtyTotal = useMemo(
    () => invoiceLines.reduce((sum, l) => sum + l.quantite, 0),
    [invoiceLines]
  );

  const invoiceDateDisplay =
    source === 'single' && activeSale
      ? formatDateShort(activeSale.dateVente)
      : selectedDateLabel;

  const paymentLabel =
    paymentMode === 'mobile_money'
      ? tp('invoice.payMobileMoney')
      : paymentMode === 'virement'
        ? tp('invoice.payBank')
        : paymentMode === 'credit'
          ? tp('invoice.payCredit')
          : tp('invoice.payCash');

  const safeLogoUrl = sanitizeImageDataUrl(shop.logoDataUrl);
  const finalInvoiceNumber = invoiceNumber.trim() || buildDefaultInvoiceNumber(selectedDate);
  const finalCustomerName = customerName.trim() || tp('invoice.walkInClient');

  function handleSelectSale(saleId: string) {
    setSelectedSaleId(saleId);
    const found = data.ventes.find((v) => v.idVente === saleId);
    if (!found) return;
    setInvoiceNumber(`FAC-${found.numero}`);
    setCustomerName(found.clientNom && found.clientNom !== '—' ? found.clientNom : '');
    const cli = found.idClient ? clientsById.get(found.idClient) : undefined;
    setCustomerPhone(cli?.telephone ?? '');
    if (found.statut === 'credit') {
      setPaymentMode('credit');
    } else if (found.paiements[0]?.mode) {
      setPaymentMode(found.paiements[0].mode);
    }
  }

  function handleGenerate() {
    if (invoiceLines.length === 0) {
      onNotify('error', tp('invoice.noLinesError'));
      return;
    }
    setPreviewOpen(true);
  }

  function handlePrint() {
    window.print();
  }

  function handleDownloadHtml() {
    const rowsHtml = invoiceLines
      .map(
        (l) => `
          <tr>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-family:monospace;color:#0040cc;">${escapeHtml(l.codeProduit)}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(l.produitNom)}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;color:#475569;">${escapeHtml(l.uniteBase)}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${l.quantite}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${escapeHtml(formatMoney(l.prixUnitaire, currency))}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(formatMoney(l.total, currency))}</td>
          </tr>`
      )
      .join('');

    const logoHtml = safeLogoUrl
      ? `<img src="${safeLogoUrl}" alt="${escapeHtml(shop.nom)}" style="width:52px;height:52px;object-fit:contain;border-radius:10px;border:1px solid #e2e8f0;padding:4px;" />`
      : '';

    const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(tp('invoice.docTitle'))} ${escapeHtml(finalInvoiceNumber)}</title>
</head>
<body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#070b2e;margin:0;padding:24px;">
  <div style="max-width:760px;margin:0 auto;background:#ffffff;border:1px solid #dce4f0;border-radius:16px;padding:32px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid #0040cc;padding-bottom:20px;">
      <div style="display:flex;align-items:center;gap:14px;">
        ${logoHtml}
        <div>
          <div style="font-size:20px;font-weight:800;color:#000073;">${escapeHtml(shop.nom)}</div>
          ${shop.adresse ? `<div style="font-size:12px;color:#52607a;margin-top:4px;">${escapeHtml(shop.adresse)}</div>` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:22px;font-weight:800;color:#0040cc;letter-spacing:0.04em;">${escapeHtml(tp('invoice.docTitle'))}</div>
        <div style="font-size:12px;font-family:monospace;margin-top:4px;">${escapeHtml(finalInvoiceNumber)}</div>
        <div style="font-size:12px;color:#52607a;margin-top:2px;">${escapeHtml(tp('invoice.dateLabel'))} : ${escapeHtml(invoiceDateDisplay)}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;margin:20px 0;font-size:13px;">
      <div>
        <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">${escapeHtml(tp('invoice.billedTo'))}</div>
        <div style="font-weight:700;margin-top:4px;">${escapeHtml(finalCustomerName)}</div>
        ${customerPhone.trim() ? `<div style="color:#475569;margin-top:2px;">${escapeHtml(customerPhone.trim())}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">${escapeHtml(tp('invoice.paymentMethod'))}</div>
        <div style="font-weight:700;margin-top:4px;">${escapeHtml(paymentLabel)}</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:16px;">
      <thead>
        <tr style="background:#0040cc;color:#ffffff;">
          <th style="padding:10px 8px;text-align:left;">${escapeHtml(tp('invoice.colCode'))}</th>
          <th style="padding:10px 8px;text-align:left;">${escapeHtml(tp('invoice.colItem'))}</th>
          <th style="padding:10px 8px;text-align:left;">${escapeHtml(tp('invoice.colUnit'))}</th>
          <th style="padding:10px 8px;text-align:right;">${escapeHtml(tp('invoice.colQty'))}</th>
          <th style="padding:10px 8px;text-align:right;">${escapeHtml(tp('invoice.colUnitPrice'))}</th>
          <th style="padding:10px 8px;text-align:right;">${escapeHtml(tp('invoice.colTotal'))}</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="display:flex;justify-content:flex-end;margin-top:20px;">
      <div style="min-width:240px;background:#f4f7fc;border:1px solid #dce4f0;border-radius:12px;padding:14px 18px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#52607a;">
          <span>${escapeHtml(tp('invoice.totalItems'))}</span>
          <span style="font-family:monospace;font-weight:700;">${invoiceQtyTotal}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px;padding-top:8px;border-top:1px solid #dce4f0;">
          <span style="font-size:13px;font-weight:700;color:#070b2e;">${escapeHtml(tp('invoice.totalDue'))}</span>
          <span style="font-size:18px;font-weight:800;font-family:monospace;color:#0040cc;">${escapeHtml(formatMoney(invoiceTotal, currency))}</span>
        </div>
      </div>
    </div>

    ${footerNote.trim() ? `<p style="margin-top:24px;font-size:12px;color:#475569;text-align:center;">${escapeHtml(footerNote.trim())}</p>` : ''}
    <p style="margin-top:8px;font-size:10px;color:#94a3b8;text-align:center;">${escapeHtml(tp('invoice.poweredBy'))}</p>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${finalInvoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('success', tp('invoice.downloadedToast'));
  }

  const whatsappSummary = useMemo(() => {
    const cleanPhone = customerPhone.replace(/[^\d]/g, '');
    const itemsText = invoiceLines
      .slice(0, 12)
      .map(
        (l) =>
          `- ${l.produitNom} (${l.quantite} ${l.uniteBase}) : ${formatMoney(l.total, currency)}`
      )
      .join('\n');
    const msg = `${tp('invoice.docTitle')} ${finalInvoiceNumber}\n${shop.nom}${
      shop.adresse ? ` · ${shop.adresse}` : ''
    }\n${tp('invoice.dateLabel')} : ${invoiceDateDisplay}\n${tp('invoice.billedTo')} : ${finalCustomerName}\n\n${itemsText}\n\n${tp('invoice.totalDue')} : ${formatMoney(invoiceTotal, currency)}\n${tp('invoice.paymentMethod')} : ${paymentLabel}`;
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [
    customerPhone,
    invoiceLines,
    currency,
    tp,
    finalInvoiceNumber,
    shop.nom,
    shop.adresse,
    invoiceDateDisplay,
    finalCustomerName,
    invoiceTotal,
    paymentLabel,
  ]);

  const saleOptions = daySales.length > 0 ? daySales : recentSales;

  return (
    <>
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white dark:border-[#22326B] dark:bg-[#0D163D]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4F0] px-4 py-4 dark:border-[#22326B] sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('invoice.title')}
              </h2>
              <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">
                {tp('invoice.subtitle')}
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52607A] dark:text-[#94A3B8]">
              {tp('invoice.previewTotal')}
            </div>
            <div className="font-mono text-sm font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
              {formatMoney(invoiceTotal, currency)}
            </div>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          {/* Source toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSource('day')}
              className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                source === 'day'
                  ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                  : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {tp('invoice.sourceDay', { date: selectedDateLabel })}
            </button>
            <button
              type="button"
              onClick={() => setSource('single')}
              className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                source === 'single'
                  ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                  : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {tp('invoice.sourceSingle')}
            </button>
          </div>

          {source === 'single' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                {tp('invoice.selectSaleLabel')}
              </label>
              {saleOptions.length === 0 ? (
                <p className="rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-xs text-[#52607A] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#94A3B8]">
                  {tp('invoice.noSalesAvailable')}
                </p>
              ) : (
                <select
                  value={selectedSaleId}
                  onChange={(e) => handleSelectSale(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2.5 text-xs font-medium text-[#070B2E] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                >
                  {saleOptions.map((s) => (
                    <option key={s.idVente} value={s.idVente}>
                      {s.numero} · {formatDateShort(s.dateVente)} · {s.lignesDetail.length} art. ·{' '}
                      {formatMoney(s.total, currency)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Invoice metadata fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                {tp('invoice.numberLabel')}
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="FAC-261226-001"
                className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 font-mono text-xs font-semibold text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                {tp('invoice.paymentMethod')}
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-xs font-medium text-[#070B2E] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
              >
                <option value="especes">{tp('invoice.payCash')}</option>
                <option value="mobile_money">{tp('invoice.payMobileMoney')}</option>
                <option value="virement">{tp('invoice.payBank')}</option>
                <option value="credit">{tp('invoice.payCredit')}</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                {tp('invoice.customerNameLabel')}
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={tp('invoice.walkInClient')}
                className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-xs text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
                {tp('invoice.customerPhoneLabel')}
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+243 812 000 000"
                className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-xs text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#52607A] dark:text-[#94A3B8]">
              {tp('invoice.noteLabel')}
            </label>
            <input
              type="text"
              value={footerNote}
              onChange={(e) => setFooterNote(e.target.value)}
              placeholder={tp('invoice.defaultNote')}
              className="w-full rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-2 text-xs text-[#070B2E] placeholder:text-[#94A3B8] focus:border-[#0040CC] focus:bg-white focus:outline-none dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-[#DCE4F0] pt-4 dark:border-[#22326B] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs tabular-nums text-[#52607A] dark:text-[#94A3B8]">
              {invoiceLines.length === 0
                ? tp('invoice.emptyHint')
                : tp('invoice.linesSummary', {
                    lines: invoiceLines.length,
                    qty: invoiceQtyTotal,
                  })}
            </p>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={invoiceLines.length === 0}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0040CC] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#000073] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-4 w-4" />
              {tp('invoice.generateButton')}
            </button>
          </div>
        </div>
      </section>

      {/* Printable Invoice Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#02082A]/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="optimus-invoice-dialog-title"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal toolbar (hidden in print) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4F0] bg-[#F4F7FC] px-4 py-3 sm:px-6">
              <h3
                id="optimus-invoice-dialog-title"
                className="font-display text-sm font-bold text-[#070B2E]"
              >
                {tp('invoice.previewTitle')} ·{' '}
                <span className="font-mono text-[#0040CC]">{finalInvoiceNumber}</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0040CC] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#000073] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {tp('invoice.printButton')}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#070B2E] transition-colors hover:border-[#0040CC] hover:text-[#0040CC] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {tp('invoice.downloadButton')}
                </button>
                <a
                  href={whatsappSummary}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#15803D] cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label={tp('ws.close')}
                  className="rounded-lg p-1.5 text-[#52607A] transition-colors hover:bg-white hover:text-[#070B2E] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Printable paper sheet */}
            <div
              id="optimus-invoice-print"
              className="max-h-[75vh] overflow-y-auto bg-white p-6 text-[#070B2E] sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0040CC] pb-5">
                <div className="flex items-center gap-3.5">
                  {safeLogoUrl && (
                    <img
                      src={safeLogoUrl}
                      alt={shop.nom}
                      className="h-14 w-14 shrink-0 rounded-xl border border-[#DCE4F0] bg-white object-contain p-1"
                    />
                  )}
                  <div>
                    <div className="font-display text-xl font-bold text-[#000073]">
                      {shop.nom}
                    </div>
                    {shop.adresse && (
                      <div className="mt-0.5 text-xs text-[#52607A]">{shop.adresse}</div>
                    )}
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <div className="font-display text-2xl font-extrabold tracking-wide text-[#0040CC]">
                    {tp('invoice.docTitle')}
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-[#070B2E]">
                    {finalInvoiceNumber}
                  </div>
                  <div className="mt-0.5 text-xs text-[#52607A]">
                    {tp('invoice.dateLabel')} : {invoiceDateDisplay}
                  </div>
                </div>
              </div>

              <div className="my-5 flex flex-wrap justify-between gap-4 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#52607A]">
                    {tp('invoice.billedTo')}
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#070B2E]">
                    {finalCustomerName}
                  </div>
                  {customerPhone.trim() && (
                    <div className="mt-0.5 font-mono text-[#52607A]">
                      {customerPhone.trim()}
                    </div>
                  )}
                </div>

                <div className="text-left sm:text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#52607A]">
                    {tp('invoice.paymentMethod')}
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#070B2E]">
                    {paymentLabel}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0040CC] text-white">
                      <th className="px-3 py-2.5 text-left font-semibold">
                        {tp('invoice.colCode')}
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold">
                        {tp('invoice.colItem')}
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold">
                        {tp('invoice.colUnit')}
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        {tp('invoice.colQty')}
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        {tp('invoice.colUnitPrice')}
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        {tp('invoice.colTotal')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F0]">
                    {invoiceLines.map((l) => (
                      <tr key={l.key}>
                        <td className="px-3 py-2.5 font-mono font-medium text-[#0040CC]">
                          {l.codeProduit}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#070B2E]">
                          {l.produitNom}
                        </td>
                        <td className="px-3 py-2.5 text-[#52607A]">{l.uniteBase}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#070B2E]">
                          {l.quantite}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#52607A]">
                          {formatMoney(l.prixUnitaire, currency)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#070B2E]">
                          {formatMoney(l.total, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex justify-end">
                <div className="w-full max-w-xs rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-4">
                  <div className="flex items-center justify-between text-xs text-[#52607A]">
                    <span>{tp('invoice.totalItems')}</span>
                    <span className="font-mono font-bold tabular-nums text-[#070B2E]">
                      {invoiceQtyTotal}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between border-t border-[#DCE4F0] pt-2.5">
                    <span className="text-xs font-bold text-[#070B2E]">
                      {tp('invoice.totalDue')}
                    </span>
                    <span className="font-mono text-lg font-extrabold tabular-nums text-[#0040CC]">
                      {formatMoney(invoiceTotal, currency)}
                    </span>
                  </div>
                </div>
              </div>

              {footerNote.trim() && (
                <p className="mt-6 text-center text-xs text-[#52607A]">
                  {footerNote.trim()}
                </p>
              )}
              <p className="mt-2 text-center text-[10px] text-[#94A3B8]">
                {tp('invoice.poweredBy')}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
