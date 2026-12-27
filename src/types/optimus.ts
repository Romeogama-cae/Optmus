export type UserRole = 'patron' | 'employe';

export type LicenceEtat = 'essai' | 'active' | 'expiree' | 'annulee';

export type DetteStatut = 'ouverte' | 'partielle' | 'en_retard' | 'soldee';

export type MouvementType =
  | 'entree_ajout'
  | 'sortie_vente'
  | 'ajustement_inventaire'
  | 'correction';

export type PaymentMode = 'especes' | 'mobile_money' | 'virement' | 'credit';

export interface Organisation {
  idOrg: string;
  nom: string;
  type: string;
  devise: string;
}

export interface Utilisateur {
  idUser: string;
  idOrg: string;
  nom: string;
  telephone: string;
  email?: string;
  role: UserRole;
  actif: boolean;
}

export interface UserSessionInfo {
  idUser: string;
  idOrg: string;
  orgNom: string;
  nom: string;
  email?: string;
  telephone: string;
  role: UserRole;
}

export interface PaiementAbonnement {
  idPaiement: string;
  idLicence: string;
  montantUsd: number;
  periode: string;
  debut: string;
  fin: string;
  reference: string;
  valide: boolean;
}

export interface Licence {
  idLicence: string;
  idOrg: string;
  formule: 'pro';
  optionMax: boolean;
  etat: LicenceEtat;
  echeance: string;
  quotaMaxUtilise: number;
  quotaMaxLimite: number;
  paiements: PaiementAbonnement[];
}

export interface Categorie {
  idCat: string;
  idOrg: string;
  nom: string;
}

export interface Conditionnement {
  idCond: string;
  idProduit: string;
  nom: string;
  facteur: number;
}

export interface Produit {
  idProduit: string;
  idOrg: string;
  idCat: string;
  codeProduit: string;
  nom: string;
  uniteBase: string;
  prixAchat: number;
  prixVente: number;
  seuilAlerte: number;
  actif: boolean;
}

export interface ProduitView extends Omit<Produit, 'prixAchat'> {
  prixAchat?: number;
  margeUnitaire?: number;
  margePct?: number;
  categorieNom: string;
  stock: number;
  stockBas: boolean;
  conditionnements: Conditionnement[];
}

export interface Client {
  idClient: string;
  idOrg: string;
  nom: string;
  telephone: string;
}

export interface ClientView extends Client {
  totalDu: number;
  nbDettesOuvertes: number;
}

export interface Fournisseur {
  idFour: string;
  idOrg: string;
  nom: string;
  telephone: string;
}

export interface MouvementStock {
  idMvt: string;
  idOrg: string;
  idProduit: string;
  idUser: string;
  type: MouvementType;
  quantite: number;
  dateMvt: string;
  motif: string;
  sourceType: 'ajout' | 'vente' | 'inventaire' | 'correction';
  sourceId: string;
}

export interface MouvementView extends MouvementStock {
  produitNom: string;
  codeProduit: string;
  userNom: string;
}

export interface LigneAjout {
  idLigne: string;
  idAjout: string;
  idProduit: string;
  quantite: number;
  prixAchat: number;
}

export interface AjoutMarchandise {
  idAjout: string;
  idOrg: string;
  idFour: string | null;
  idUser: string;
  dateAjout: string;
  total: number;
  note: string;
  lignes: LigneAjout[];
}

export interface AjoutView extends AjoutMarchandise {
  fournisseurNom: string;
  userNom: string;
  lignesDetail: Array<
    LigneAjout & {
      produitNom: string;
      codeProduit: string;
      categorieNom: string;
      uniteBase: string;
    }
  >;
}

export interface LigneVente {
  idLigne: string;
  idVente: string;
  idProduit: string;
  quantite: number;
  prixUnitaire: number;
}

export interface Paiement {
  idPaiement: string;
  idVente: string;
  montant: number;
  mode: Exclude<PaymentMode, 'credit'>;
  datePaiement: string;
}

export interface Vente {
  idVente: string;
  idOrg: string;
  idClient: string | null;
  idUser: string;
  numero: string;
  dateVente: string;
  total: number;
  montantRecu?: number;
  monnaieRendue?: number;
  statut: 'payee' | 'credit';
  lignes: LigneVente[];
  paiements: Paiement[];
}

export interface VenteView extends Vente {
  clientNom: string;
  userNom: string;
  margeEstimee?: number;
  lignesDetail: Array<
    LigneVente & {
      produitNom: string;
      codeProduit: string;
      categorieNom: string;
      uniteBase: string;
    }
  >;
}

export interface Remboursement {
  idRemb: string;
  idDette: string;
  idUser: string;
  montant: number;
  mode: Exclude<PaymentMode, 'credit'>;
  dateRemb: string;
}

export interface DetteArticle {
  idProduit?: string;
  codeProduit: string;
  nom: string;
  quantite: number;
  prixUnitaire?: number;
  montantTotal: number;
}

export interface Dette {
  idDette: string;
  idOrg: string;
  idClient: string;
  idVente: string | null;
  idUser: string;
  montantInitial: number;
  dateLimite: string;
  note: string;
  articles?: DetteArticle[];
  creeLe: string;
  remboursements: Remboursement[];
}

export interface DetteView extends Dette {
  clientNom: string;
  clientTelephone: string;
  userNom: string;
  totalRembourse: number;
  reste: number;
  enRetard: boolean;
  statut: DetteStatut;
}

export interface LigneInventaire {
  idLigne: string;
  idInv: string;
  idProduit: string;
  stockTheorique: number;
  qteComptee: number;
  ecart: number;
}

export interface Inventaire {
  idInv: string;
  idOrg: string;
  idUser: string;
  dateInv: string;
  statut: 'valide';
  note: string;
  lignes: LigneInventaire[];
}

export interface InventaireView extends Inventaire {
  userNom: string;
  lignesDetail: Array<LigneInventaire & { produitNom: string; codeProduit: string; uniteBase: string }>;
}

export interface JournalAudit {
  idAudit: string;
  idOrg: string;
  idUser: string;
  action: string;
  ancien: string;
  nouveau: string;
  dateAction: string;
}

export interface JournalAuditView extends JournalAudit {
  userNom: string;
}

export interface AssistantMessage {
  idMsg: string;
  role: 'user' | 'assistant';
  texte: string;
  dateMsg: string;
  outilsUtilises?: string[];
}

export interface DashboardSummary {
  ventesJourNombre: number;
  ventesJourTotal: number;
  margeJour?: number;
  tauxMargeJour?: number;
  produitsActifs: number;
  produitsStockBas: number;
  dettesTotalReste: number;
  dettesEnRetardCount: number;
  dettesEnRetardTotal: number;
  valeurStockAchat?: number;
  valeurStockVente: number;
}

export interface WorkspaceBootstrap {
  organisations: Organisation[];
  organisation: Organisation;
  utilisateurs: Utilisateur[];
  currentUser: Utilisateur;
  licence: Licence;
  categories: Categorie[];
  fournisseurs: Fournisseur[];
  clients: ClientView[];
  produits: ProduitView[];
  mouvements: MouvementView[];
  ajouts: AjoutView[];
  ventes: VenteView[];
  dettes: DetteView[];
  inventaires: InventaireView[];
  audit: JournalAuditView[];
  messages: AssistantMessage[];
  summary: DashboardSummary;
}

export interface TeamStatus {
  configured: boolean;
  envManaged: boolean;
  adminName?: string;
  adminEmail?: string;
}

export interface TeamSessionUser {
  idAdmin: string;
  nom: string;
  email: string;
  role: 'admin_caex';
}

export interface TeamOrgOverview {
  organisation: Organisation;
  licence: Licence;
  nbUtilisateurs: number;
  nbProduits: number;
  nbVentes: number;
  dettesReste: number;
  revenuAbonnementUsd: number;
  patronNom: string;
  patronEmail?: string;
  patronPasswordConfigured: boolean;
}

export interface TeamPaymentRow extends PaiementAbonnement {
  idOrg: string;
  orgNom: string;
  saisiParNom: string;
}

export interface TeamAuditRow extends JournalAuditView {
  orgNom: string;
}

export interface TeamDashboardData {
  admin: TeamSessionUser;
  kpis: {
    totalOrganisations: number;
    licencesActives: number;
    licencesEssai: number;
    licencesLectureSeule: number;
    revenusValidesUsd: number;
    requetesMaxMois: number;
    optionsMaxActives: number;
  };
  organisations: TeamOrgOverview[];
  paiements: TeamPaymentRow[];
  audit: TeamAuditRow[];
}

