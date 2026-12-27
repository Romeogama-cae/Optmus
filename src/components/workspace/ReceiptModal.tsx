import { useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Printer, X } from 'lucide-react';
import type { VenteView, WorkspaceBootstrap } from '../../types/optimus';
import {
  getMockShopInfo,
  PROFILE_UPDATED_EVENT,
  type MockShopInfo,
} from '../../api/profile';
import { formatDateOnly, formatMoney } from '../../lib/format';

interface ReceiptModalProps {
  sale: VenteView;
  data: WorkspaceBootstrap;
  onClose: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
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

function formatReceiptDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  return `${dd}/${mm}/${yyyy}`;
}

function formatReceiptTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mi}`;
}

function buildNumericCode(numero: string, iso: string): string {
  const numDigits = numero.replace(/\D/g, '').padStart(8, '0').slice(-8);
  const d = new Date(iso);
  const dateDigits = Number.isNaN(d.getTime())
    ? '01012026'
    : `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${d.getFullYear()}`;
  return `${numDigits}${dateDigits}`;
}

function buildBarcodeWidths(code: string): number[] {
  const bars: number[] = [];
  // Fixed start guard pattern
  bars.push(2, 1, 2);
  for (let i = 0; i < code.length; i += 1) {
    const digit = code.charCodeAt(i) % 10;
    bars.push(1 + (digit % 3));
    bars.push(1 + ((digit + 1) % 2));
    bars.push(1 + ((digit + 2) % 3));
    bars.push(1 + ((digit + 3) % 2));
  }
  // Fixed end guard pattern
  bars.push(2, 1, 2);
  return bars;
}

export function ReceiptModal({ sale, data, onClose, onNotify }: ReceiptModalProps) {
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

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const productsMap = useMemo(
    () => new Map(data.produits.map((p) => [p.idProduit, p])),
    [data.produits]
  );

  const client = useMemo(
    () => (sale.idClient ? data.clients.find((c) => c.idClient === sale.idClient) : undefined),
    [data.clients, sale.idClient]
  );

  const linkedDebt = useMemo(
    () => data.dettes.find((d) => d.idVente === sale.idVente),
    [data.dettes, sale.idVente]
  );

  const lines = useMemo(
    () =>
      sale.lignesDetail.map((l) => {
        const prod = productsMap.get(l.idProduit);
        return {
          key: l.idLigne,
          codeProduit: prod?.codeProduit ?? l.codeProduit,
          produitNom: prod?.nom ?? l.produitNom,
          uniteBase: prod?.uniteBase ?? l.uniteBase,
          quantite: l.quantite,
          prixUnitaire: l.prixUnitaire,
          total: l.quantite * l.prixUnitaire,
        };
      }),
    [sale.lignesDetail, productsMap]
  );

  const qtyTotal = useMemo(
    () => lines.reduce((sum, l) => sum + l.quantite, 0),
    [lines]
  );

  const paidAmount = useMemo(
    () => sale.paiements.reduce((sum, p) => sum + p.montant, 0),
    [sale.paiements]
  );

  const montantRecu =
    typeof sale.montantRecu === 'number' && Number.isFinite(sale.montantRecu)
      ? sale.montantRecu
      : paidAmount;

  const resteAPayer = Math.max(0, Math.round((sale.total - paidAmount) * 100) / 100);
  const monnaieRendue =
    typeof sale.monnaieRendue === 'number' && Number.isFinite(sale.monnaieRendue)
      ? sale.monnaieRendue
      : Math.max(0, Math.round((montantRecu - sale.total) * 100) / 100);

  const receiptNumber = `REC-${sale.numero}`;
  const receiptDate = formatReceiptDate(sale.dateVente);
  const receiptTime = formatReceiptTime(sale.dateVente);
  const cashierName = (sale.userNom || data.currentUser.nom || 'CAISSIER').toUpperCase();
  const customerName =
    sale.clientNom && sale.clientNom !== '—'
      ? sale.clientNom
      : client?.nom || 'Client comptoir';
  const customerPhone = client?.telephone?.trim() || '';
  const safeLogoUrl = sanitizeImageDataUrl(shop.logoDataUrl);
  const barcodeCode = useMemo(
    () => buildNumericCode(sale.numero, sale.dateVente),
    [sale.numero, sale.dateVente]
  );
  const barcodeBars = useMemo(() => buildBarcodeWidths(barcodeCode), [barcodeCode]);
  const thankYouNote = 'Merci pour votre confiance !';

  function handlePrint() {
    window.print();
  }

  function handleDownloadHtml() {
    const rowsHtml = lines
      .map(
        (l) => `
          <tr>
            <td style="padding:3px 4px 3px 0;text-align:left;vertical-align:top;">${escapeHtml(l.produitNom)}</td>
            <td style="padding:3px 4px;text-align:right;vertical-align:top;white-space:nowrap;">${l.quantite}</td>
            <td style="padding:3px 4px;text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(formatMoney(l.prixUnitaire, currency))}</td>
            <td style="padding:3px 0 3px 4px;text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(formatMoney(l.total, currency))}</td>
          </tr>`
      )
      .join('');

    const logoHtml = safeLogoUrl
      ? `<img src="${safeLogoUrl}" alt="${escapeHtml(shop.nom)}" style="width:40px;height:40px;object-fit:contain;border-radius:4px;" />`
      : '';

    const barcodeHtml = barcodeBars
      .map((w, idx) =>
        idx % 2 === 0
          ? `<span style="display:inline-block;width:${w}px;height:44px;background:#111827;"></span>`
          : `<span style="display:inline-block;width:${w}px;height:44px;background:transparent;"></span>`
      )
      .join('');

    const balanceBlockHtml =
      resteAPayer > 0
        ? `<div style="display:flex;justify-content:space-between;margin-top:3px;font-weight:700;">
             <span>RESTE (DETTE)</span>
             <span>${escapeHtml(formatMoney(resteAPayer, currency))}</span>
           </div>
           ${linkedDebt?.dateLimite ? `<div style="font-size:11px;margin-top:2px;">Échéance : ${escapeHtml(formatDateOnly(linkedDebt.dateLimite))}</div>` : ''}`
        : `<div style="display:flex;justify-content:space-between;margin-top:3px;font-weight:700;">
             <span>MONNAIE</span>
             <span>${escapeHtml(formatMoney(monnaieRendue, currency))}</span>
           </div>`;

    const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Reçu ${escapeHtml(receiptNumber)}</title>
</head>
<body style="font-family:'JetBrains Mono','Courier New',Courier,monospace;background:#e5e7eb;color:#111827;margin:0;padding:24px;">
  <div style="max-width:360px;margin:0 auto;background:#ffffff;padding:26px 22px;box-shadow:0 8px 28px rgba(0,0,0,0.12);font-size:12px;line-height:1.45;">
    <div style="text-align:center;">
      <div style="display:inline-flex;align-items:center;justify-content:center;gap:10px;">
        ${logoHtml}
        <span style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:24px;font-weight:900;letter-spacing:-0.02em;color:#111827;">${escapeHtml(shop.nom)}</span>
      </div>
      ${shop.adresse ? `<div style="margin-top:6px;font-size:11px;">${escapeHtml(shop.adresse)}</div>` : ''}
    </div>

    <div style="margin-top:16px;font-size:11px;">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span>Reçu ${escapeHtml(receiptNumber)}</span>
        <span>Caissier : ${escapeHtml(cashierName)}</span>
      </div>
      <div style="display:flex;gap:14px;margin-top:2px;">
        <span>${escapeHtml(receiptDate)}</span>
        <span>${escapeHtml(receiptTime)}</span>
      </div>
      ${customerName !== 'Client comptoir' ? `<div style="margin-top:2px;">Client : ${escapeHtml(customerName)}${customerPhone ? ` · ${escapeHtml(customerPhone)}` : ''}</div>` : ''}
    </div>

    <table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:11px;">
      <thead>
        <tr style="font-weight:700;">
          <th style="padding:4px 4px 6px 0;text-align:left;">ARTICLE</th>
          <th style="padding:4px;text-align:right;">QTÉ</th>
          <th style="padding:4px;text-align:right;">PRIX</th>
          <th style="padding:4px 0 6px 4px;text-align:right;">TOTAL</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="border-top:1px dashed #1f2937;margin:14px 0 12px;"></div>

    <div style="margin-left:auto;width:72%;font-size:12px;">
      <div style="display:flex;justify-content:space-between;">
        <span>ARTICLES</span>
        <span>${qtyTotal}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:2px;">
        <span>SOUS-TOTAL</span>
        <span>${escapeHtml(formatMoney(sale.total, currency))}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px;font-weight:900;font-size:19px;">
        <span>TOTAL</span>
        <span>${escapeHtml(formatMoney(sale.total, currency))}</span>
      </div>
    </div>

    <div style="margin-top:16px;font-size:11px;">
      <div style="display:flex;justify-content:space-between;font-weight:700;">
        <span>ESPÈCES</span>
        <span>${escapeHtml(formatMoney(montantRecu, currency))}</span>
      </div>
      <div style="margin-top:2px;">Vente # : ${escapeHtml(sale.numero)}</div>
      <div>Reçu # : ${escapeHtml(receiptNumber)}</div>
      ${balanceBlockHtml}
    </div>

    <div style="border-top:1px dashed #1f2937;margin:16px 0 12px;"></div>

    <div style="text-align:center;font-size:11px;">
      <div>${escapeHtml(thankYouNote)}</div>
      <div>À bientôt chez ${escapeHtml(shop.nom)} !</div>
      <div style="margin-top:4px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;">Document non normalisé</div>
    </div>

    <div style="margin-top:14px;text-align:center;">
      <div style="display:inline-flex;align-items:stretch;justify-content:center;gap:0;">${barcodeHtml}</div>
      <div style="margin-top:6px;font-size:11px;letter-spacing:0.12em;">${escapeHtml(barcodeCode)}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('success', 'Reçu téléchargé.');
  }

  const whatsappHref = useMemo(() => {
    const cleanPhone = customerPhone.replace(/[^\d]/g, '');
    const itemsText = lines
      .slice(0, 16)
      .map((l) => `- ${l.produitNom} x${l.quantite} : ${formatMoney(l.total, currency)}`)
      .join('\n');
    const balanceLine =
      resteAPayer > 0
        ? `Reste à payer (dette) : ${formatMoney(resteAPayer, currency)}${
            linkedDebt?.dateLimite ? `\nDate limite : ${formatDateOnly(linkedDebt.dateLimite)}` : ''
          }`
        : `Monnaie à rendre : ${formatMoney(monnaieRendue, currency)}`;
    const msg = `${shop.nom}${shop.adresse ? `\n${shop.adresse}` : ''}\nReçu ${receiptNumber}\n${receiptDate} ${receiptTime}\nCaissier : ${cashierName}${
      customerName !== 'Client comptoir' ? `\nClient : ${customerName}` : ''
    }\n\n${itemsText}\n\nTOTAL : ${formatMoney(sale.total, currency)}\nESPÈCES : ${formatMoney(montantRecu, currency)}\n${balanceLine}\n\n${thankYouNote}\nDocument non normalisé`;
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [
    customerPhone,
    lines,
    currency,
    resteAPayer,
    linkedDebt,
    monnaieRendue,
    shop.nom,
    shop.adresse,
    receiptNumber,
    receiptDate,
    receiptTime,
    cashierName,
    customerName,
    sale.total,
    montantRecu,
  ]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#02082A]/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="optimus-receipt-dialog-title"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#DCE4F0] bg-[#E5E7EB] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toolbar (hidden in print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D1D5DB] bg-white px-4 py-3">
          <h3
            id="optimus-receipt-dialog-title"
            className="font-display text-xs font-bold text-[#111827]"
          >
            Reçu · <span className="font-mono text-[#0040CC]">{receiptNumber}</span>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 rounded-lg bg-[#111827] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#000000] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimer
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#111827] transition-colors hover:border-[#111827] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Télécharger
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#15803D] cursor-pointer"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le reçu"
              className="rounded-lg p-1.5 text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thermal paper ticket preview */}
        <div className="max-h-[78vh] overflow-y-auto p-4 sm:p-6">
          <div
            id="optimus-receipt-print"
            className="mx-auto w-full max-w-[360px] bg-white px-5 py-7 font-mono text-[11.5px] leading-[1.45] text-[#111827] shadow-[0_6px_24px_rgba(0,0,0,0.14)]"
          >
            {/* Centered store logo + name + address */}
            <div className="text-center">
              <div className="inline-flex max-w-full items-center justify-center gap-2.5">
                {safeLogoUrl && (
                  <img
                    src={safeLogoUrl}
                    alt={shop.nom}
                    className="h-10 w-10 shrink-0 object-contain"
                  />
                )}
                <span className="font-display text-2xl font-black leading-tight tracking-tight text-[#111827]">
                  {shop.nom}
                </span>
              </div>
              {shop.adresse && (
                <div className="mt-1.5 whitespace-pre-line text-[11px] text-[#1F2937]">
                  {shop.adresse}
                </div>
              )}
            </div>

            {/* Compact store transaction header */}
            <div className="mt-4 space-y-0.5 text-[10.5px] text-[#1F2937]">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <span>Reçu {receiptNumber}</span>
                <span>Caissier : {cashierName}</span>
              </div>
              <div className="flex items-center gap-4 tabular-nums">
                <span>{receiptDate}</span>
                <span>{receiptTime}</span>
              </div>
              {customerName !== 'Client comptoir' && (
                <div className="pt-0.5">
                  Client : {customerName}
                  {customerPhone ? ` · ${customerPhone}` : ''}
                </div>
              )}
            </div>

            {/* Minimal 4-column thermal items table */}
            <table className="mt-4 w-full border-collapse text-[11px]">
              <thead>
                <tr className="font-bold uppercase text-[#111827]">
                  <th className="py-1 pr-2 text-left">Article</th>
                  <th className="px-1.5 py-1 text-right">Qté</th>
                  <th className="px-1.5 py-1 text-right">Prix</th>
                  <th className="py-1 pl-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.key} className="align-top text-[#1F2937]">
                    <td className="py-0.5 pr-2 text-left">{l.produitNom}</td>
                    <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                      {l.quantite}
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-0.5 text-right tabular-nums">
                      {formatMoney(l.prixUnitaire, currency)}
                    </td>
                    <td className="whitespace-nowrap py-0.5 pl-1.5 text-right tabular-nums">
                      {formatMoney(l.total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Dashed divider */}
            <div className="my-3.5 border-t border-dashed border-[#1F2937]" />

            {/* Right-indented totals */}
            <div className="ml-auto w-[76%] space-y-0.5 text-[11.5px]">
              <div className="flex items-center justify-between text-[#1F2937]">
                <span>ARTICLES</span>
                <span className="tabular-nums">{qtyTotal}</span>
              </div>
              <div className="flex items-center justify-between text-[#1F2937]">
                <span>SOUS-TOTAL</span>
                <span className="tabular-nums">{formatMoney(sale.total, currency)}</span>
              </div>
              <div className="flex items-baseline justify-between pt-1.5 text-[19px] font-black leading-none text-[#111827]">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatMoney(sale.total, currency)}</span>
              </div>
            </div>

            {/* Cash payment details */}
            <div className="mt-4 space-y-0.5 text-[11px] text-[#1F2937]">
              <div className="flex items-center justify-between font-bold text-[#111827]">
                <span>ESPÈCES</span>
                <span className="tabular-nums">{formatMoney(montantRecu, currency)}</span>
              </div>
              <div>Vente # : {sale.numero}</div>
              <div>Reçu # : {receiptNumber}</div>
              {resteAPayer > 0 ? (
                <>
                  <div className="flex items-center justify-between pt-1 font-bold text-[#111827]">
                    <span>RESTE (DETTE)</span>
                    <span className="tabular-nums">{formatMoney(resteAPayer, currency)}</span>
                  </div>
                  {linkedDebt?.dateLimite && (
                    <div className="text-[10.5px]">
                      Échéance : {formatDateOnly(linkedDebt.dateLimite)}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center justify-between pt-1 font-bold text-[#111827]">
                  <span>MONNAIE</span>
                  <span className="tabular-nums">{formatMoney(monnaieRendue, currency)}</span>
                </div>
              )}
            </div>

            {/* Dashed divider */}
            <div className="my-4 border-t border-dashed border-[#1F2937]" />

            {/* Centered footer message + Document non normalisé */}
            <div className="space-y-0.5 text-center text-[10.5px] text-[#1F2937]">
              <div>{thankYouNote}</div>
              <div>À bientôt chez {shop.nom} !</div>
              <div className="pt-1 font-bold uppercase tracking-wider text-[#111827]">
                Document non normalisé
              </div>
            </div>

            {/* Crisp monochrome barcode bars + numeric identifier */}
            <div className="mt-3.5 text-center">
              <div className="inline-flex h-11 items-stretch justify-center">
                {barcodeBars.map((w, idx) => (
                  <span
                    key={idx}
                    style={{ width: `${w}px` }}
                    className={idx % 2 === 0 ? 'bg-[#111827]' : 'bg-transparent'}
                  />
                ))}
              </div>
              <div className="mt-1.5 text-[10.5px] tracking-[0.14em] text-[#111827] tabular-nums">
                {barcodeCode}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
