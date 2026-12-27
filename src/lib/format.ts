import type { DetteStatut, LicenceEtat, MouvementType } from '../types/optimus';

export function formatMoney(amount: number, currency = 'CDF'): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const code = (currency || 'CDF').toUpperCase();
  const isCdf = code === 'CDF' || code === 'FC';
  const isUsd = code === 'USD' || code === '$';
  const isWhole = Math.abs(num - Math.round(num)) < 0.005;
  const formatted = num.toLocaleString('fr-FR', {
    minimumFractionDigits: isCdf || (isUsd && isWhole) ? 0 : 2,
    maximumFractionDigits: isCdf ? 0 : 2,
  });
  if (isCdf) return `${formatted} FC`;
  if (isUsd) return `${formatted} $`;
  return `${formatted} ${code}`;
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateShort(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = String(d.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

export function labelMouvement(type: MouvementType): string {
  switch (type) {
    case 'entree_ajout':
      return 'Entrée marchandise';
    case 'sortie_vente':
      return 'Sortie vente';
    case 'ajustement_inventaire':
      return 'Ajustement inventaire';
    case 'correction':
      return 'Correction manuelle';
  }
}

export function labelDetteStatut(statut: DetteStatut): string {
  switch (statut) {
    case 'ouverte':
      return 'Ouverte';
    case 'partielle':
      return 'Partiellement payée';
    case 'en_retard':
      return 'En retard';
    case 'soldee':
      return 'Soldée';
  }
}

export function labelLicenceEtat(etat: LicenceEtat): string {
  switch (etat) {
    case 'essai':
      return 'Essai';
    case 'active':
      return 'Active';
    case 'expiree':
      return 'Expirée (lecture seule)';
    case 'annulee':
      return 'Annulée (export seul)';
  }
}

export function labelPaymentMode(mode: string): string {
  switch (mode) {
    case 'especes':
      return 'Espèces';
    case 'mobile_money':
      return 'Mobile Money';
    case 'virement':
      return 'Virement';
    case 'credit':
      return 'Crédit (dette)';
    default:
      return mode;
  }
}

export function labelToolName(name: string): string {
  switch (name) {
    case 'get_low_stock_products':
      return 'Stock bas';
    case 'get_daily_summary':
      return 'Résumé du jour';
    case 'get_overdue_and_open_debts':
      return 'Dettes & retards';
    case 'get_product_catalog':
      return 'Catalogue produits';
    case 'get_recent_movements':
      return 'Mouvements récents';
    default:
      return name;
  }
}
