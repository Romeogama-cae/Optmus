import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AjoutMarchandise,
  AjoutView,
  AssistantMessage,
  Categorie,
  Client,
  ClientView,
  Conditionnement,
  DashboardSummary,
  Dette,
  DetteStatut,
  DetteView,
  Fournisseur,
  Inventaire,
  InventaireView,
  JournalAudit,
  JournalAuditView,
  Licence,
  MouvementStock,
  MouvementView,
  Organisation,
  Produit,
  ProduitView,
  TeamAuditRow,
  TeamDashboardData,
  TeamOrgOverview,
  TeamPaymentRow,
  TeamSessionUser,
  UserRole,
  Utilisateur,
  Vente,
  VenteView,
  WorkspaceBootstrap,
} from '../src/types/optimus.ts';

export interface StoredAdminAccount {
  idAdmin: string;
  nom: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredUtilisateur extends Utilisateur {
  passwordSalt?: string;
  passwordHash?: string;
}

export function sanitizeUser(u: StoredUtilisateur): Utilisateur {
  return {
    idUser: u.idUser,
    idOrg: u.idOrg,
    nom: u.nom,
    telephone: u.telephone,
    email: u.email,
    role: u.role,
    actif: u.actif,
  };
}

export interface DatabaseState {
  organisations: Organisation[];
  utilisateurs: StoredUtilisateur[];
  licences: Licence[];
  categories: Categorie[];
  conditionnements: Conditionnement[];
  produits: Produit[];
  fournisseurs: Fournisseur[];
  clients: Client[];
  ajouts: AjoutMarchandise[];
  ventes: Vente[];
  dettes: Dette[];
  inventaires: Inventaire[];
  mouvements: MouvementStock[];
  audit: JournalAudit[];
  conversations: Record<string, AssistantMessage[]>;
  productSeqByOrg: Record<string, number>;
  saleSeqByOrg: Record<string, number>;
  adminAccount?: StoredAdminAccount;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'optimus-store.json');

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function dateOnlyDaysOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}

function roundMoney(n: number): number {
  return Math.round(n);
}

export function createSeedDatabase(): DatabaseState {
  const org1 = 'org-marche';
  const org2 = 'org-soleil';

  const now0 = isoDateDaysAgo(0);
  const ago1 = isoDateDaysAgo(1);
  const ago2 = isoDateDaysAgo(2);
  const ago3 = isoDateDaysAgo(3);
  const ago5 = isoDateDaysAgo(5);
  const ago8 = isoDateDaysAgo(8);

  const organisations: Organisation[] = [
    {
      idOrg: org1,
      nom: 'Épicerie du Marché',
      type: 'Alimentation générale',
      devise: 'CDF',
    },
    {
      idOrg: org2,
      nom: 'Quincaillerie Soleil',
      type: 'Outillage & matériaux',
      devise: 'CDF',
    },
  ];

  const utilisateurs: Utilisateur[] = [
    {
      idUser: 'usr-patron-1',
      idOrg: org1,
      nom: 'Mireille Kabongo',
      telephone: '+243 81 240 1180',
      role: 'patron',
      actif: true,
    },
    {
      idUser: 'usr-emp-1',
      idOrg: org1,
      nom: 'Samuel Ilunga',
      telephone: '+243 82 511 9042',
      role: 'employe',
      actif: true,
    },
    {
      idUser: 'usr-patron-2',
      idOrg: org2,
      nom: 'Jonas Mbuyi',
      telephone: '+243 99 304 2210',
      role: 'patron',
      actif: true,
    },
    {
      idUser: 'usr-emp-2',
      idOrg: org2,
      nom: 'Nadia Kalala',
      telephone: '+243 85 108 7731',
      role: 'employe',
      actif: true,
    },
  ];

  const licences: Licence[] = [
    {
      idLicence: 'lic-marche',
      idOrg: org1,
      formule: 'pro',
      optionMax: true,
      etat: 'active',
      echeance: dateOnlyDaysOffset(290),
      quotaMaxUtilise: 14,
      quotaMaxLimite: 150,
      paiements: [
        {
          idPaiement: 'pay-ab-1',
          idLicence: 'lic-marche',
          montantUsd: 84,
          periode: 'Annuel Pro + Max',
          debut: dateOnlyDaysOffset(-75),
          fin: dateOnlyDaysOffset(290),
          reference: 'MM-2026-08421',
          valide: true,
        },
      ],
    },
    {
      idLicence: 'lic-soleil',
      idOrg: org2,
      formule: 'pro',
      optionMax: false,
      etat: 'essai',
      echeance: dateOnlyDaysOffset(12),
      quotaMaxUtilise: 0,
      quotaMaxLimite: 0,
      paiements: [],
    },
  ];

  const categories: Categorie[] = [
    { idCat: 'cat-boissons', idOrg: org1, nom: 'Boissons' },
    { idCat: 'cat-cereales', idOrg: org1, nom: 'Céréales & secs' },
    { idCat: 'cat-huiles', idOrg: org1, nom: 'Huiles & cuisine' },
    { idCat: 'cat-hygiene', idOrg: org1, nom: 'Hygiène' },
    { idCat: 'cat-visserie', idOrg: org2, nom: 'Visserie & fixations' },
    { idCat: 'cat-peinture', idOrg: org2, nom: 'Peinture & enduits' },
  ];

  const produits: Produit[] = [
    {
      idProduit: 'prd-1',
      idOrg: org1,
      idCat: 'cat-cereales',
      codeProduit: 'PRD-000001',
      nom: 'Riz parfumé 5 kg',
      uniteBase: 'sac',
      prixAchat: 17500,
      prixVente: 24000,
      seuilAlerte: 10,
      actif: true,
    },
    {
      idProduit: 'prd-2',
      idOrg: org1,
      idCat: 'cat-huiles',
      codeProduit: 'PRD-000002',
      nom: 'Huile végétale 1 L',
      uniteBase: 'bouteille',
      prixAchat: 5300,
      prixVente: 7700,
      seuilAlerte: 15,
      actif: true,
    },
    {
      idProduit: 'prd-3',
      idOrg: org1,
      idCat: 'cat-cereales',
      codeProduit: 'PRD-000003',
      nom: 'Sucre blanc 1 kg',
      uniteBase: 'paquet',
      prixAchat: 3200,
      prixVente: 4600,
      seuilAlerte: 12,
      actif: true,
    },
    {
      idProduit: 'prd-4',
      idOrg: org1,
      idCat: 'cat-boissons',
      codeProduit: 'PRD-000004',
      nom: 'Eau minérale 1,5 L',
      uniteBase: 'bouteille',
      prixAchat: 1300,
      prixVente: 2400,
      seuilAlerte: 24,
      actif: true,
    },
    {
      idProduit: 'prd-5',
      idOrg: org1,
      idCat: 'cat-hygiene',
      codeProduit: 'PRD-000005',
      nom: 'Savon liquide 500 ml',
      uniteBase: 'flacon',
      prixAchat: 3900,
      prixVente: 6200,
      seuilAlerte: 8,
      actif: true,
    },
    {
      idProduit: 'prd-6',
      idOrg: org1,
      idCat: 'cat-boissons',
      codeProduit: 'PRD-000006',
      nom: 'Lait concentré 400 g',
      uniteBase: 'boîte',
      prixAchat: 3100,
      prixVente: 4500,
      seuilAlerte: 14,
      actif: true,
    },
    // Org 2 isolated products
    {
      idProduit: 'prd-s1',
      idOrg: org2,
      idCat: 'cat-visserie',
      codeProduit: 'PRD-000001',
      nom: 'Clous acier 60 mm (1 kg)',
      uniteBase: 'boîte',
      prixAchat: 5900,
      prixVente: 9500,
      seuilAlerte: 10,
      actif: true,
    },
    {
      idProduit: 'prd-s2',
      idOrg: org2,
      idCat: 'cat-peinture',
      codeProduit: 'PRD-000002',
      nom: 'Peinture blanche mate 5 L',
      uniteBase: 'seau',
      prixAchat: 32000,
      prixVente: 45000,
      seuilAlerte: 6,
      actif: true,
    },
  ];

  const conditionnements: Conditionnement[] = [
    { idCond: 'cond-1', idProduit: 'prd-4', nom: 'Pack de 6', facteur: 6 },
    { idCond: 'cond-2', idProduit: 'prd-2', nom: 'Carton de 12', facteur: 12 },
    { idCond: 'cond-3', idProduit: 'prd-3', nom: 'Ballot de 10', facteur: 10 },
    { idCond: 'cond-4', idProduit: 'prd-s1', nom: 'Carton de 20', facteur: 20 },
  ];

  const fournisseurs: Fournisseur[] = [
    { idFour: 'four-1', idOrg: org1, nom: 'Dépôt Central Kasaï', telephone: '+243 81 900 1200' },
    { idFour: 'four-2', idOrg: org1, nom: 'Distributeur Lualaba', telephone: '+243 99 450 3388' },
    { idFour: 'four-3', idOrg: org2, nom: 'Import Matériaux Sud', telephone: '+243 84 312 0099' },
  ];

  const clients: Client[] = [
    { idClient: 'cli-1', idOrg: org1, nom: 'Aline Tshilombo', telephone: '+243 82 310 4412' },
    { idClient: 'cli-2', idOrg: org1, nom: 'Boulangerie Le Matin', telephone: '+243 99 180 7701' },
    { idClient: 'cli-3', idOrg: org1, nom: 'Patrick Mutombo', telephone: '+243 85 744 2190' },
    { idClient: 'cli-s1', idOrg: org2, nom: 'Atelier Bois Moderne', telephone: '+243 81 660 5510' },
  ];

  // Stock strictly derived from movements ledger!
  const mouvements: MouvementStock[] = [
    // Org 1 initial merchandise additions
    {
      idMvt: 'mvt-1',
      idOrg: org1,
      idProduit: 'prd-1',
      idUser: 'usr-patron-1',
      type: 'entree_ajout',
      quantite: 25,
      dateMvt: ago8,
      motif: 'Réception initiale Dépôt Central',
      sourceType: 'ajout',
      sourceId: 'aj-1',
    },
    {
      idMvt: 'mvt-2',
      idOrg: org1,
      idProduit: 'prd-2',
      idUser: 'usr-patron-1',
      type: 'entree_ajout',
      quantite: 30,
      dateMvt: ago8,
      motif: 'Réception initiale Dépôt Central',
      sourceType: 'ajout',
      sourceId: 'aj-1',
    },
    {
      idMvt: 'mvt-3',
      idOrg: org1,
      idProduit: 'prd-3',
      idUser: 'usr-patron-1',
      type: 'entree_ajout',
      quantite: 40,
      dateMvt: ago8,
      motif: 'Réception initiale Dépôt Central',
      sourceType: 'ajout',
      sourceId: 'aj-1',
    },
    {
      idMvt: 'mvt-4',
      idOrg: org1,
      idProduit: 'prd-4',
      idUser: 'usr-patron-1',
      type: 'entree_ajout',
      quantite: 36,
      dateMvt: ago5,
      motif: 'Arrivage boissons semaine',
      sourceType: 'ajout',
      sourceId: 'aj-2',
    },
    {
      idMvt: 'mvt-5',
      idOrg: org1,
      idProduit: 'prd-5',
      idUser: 'usr-patron-1',
      type: 'entree_ajout',
      quantite: 18,
      dateMvt: ago5,
      motif: 'Arrivage hygiène',
      sourceType: 'ajout',
      sourceId: 'aj-2',
    },
    {
      idMvt: 'mvt-6',
      idOrg: org1,
      idProduit: 'prd-6',
      idUser: 'usr-patron-1',
      type: 'entree_ajout',
      quantite: 22,
      dateMvt: ago5,
      motif: 'Arrivage boissons semaine',
      sourceType: 'ajout',
      sourceId: 'aj-2',
    },
    // Org 1 sales movements leaving low stock alerts on Rice (6), Oil (9), Water (18)!
    {
      idMvt: 'mvt-7',
      idOrg: org1,
      idProduit: 'prd-1',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -14,
      dateMvt: ago3,
      motif: 'Vente VNT-0001',
      sourceType: 'vente',
      sourceId: 'vnt-1',
    },
    {
      idMvt: 'mvt-8',
      idOrg: org1,
      idProduit: 'prd-2',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -15,
      dateMvt: ago3,
      motif: 'Vente VNT-0001',
      sourceType: 'vente',
      sourceId: 'vnt-1',
    },
    {
      idMvt: 'mvt-9',
      idOrg: org1,
      idProduit: 'prd-4',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -18,
      dateMvt: ago2,
      motif: 'Vente VNT-0002',
      sourceType: 'vente',
      sourceId: 'vnt-2',
    },
    {
      idMvt: 'mvt-10',
      idOrg: org1,
      idProduit: 'prd-3',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -10,
      dateMvt: ago2,
      motif: 'Vente VNT-0002',
      sourceType: 'vente',
      sourceId: 'vnt-2',
    },
    {
      idMvt: 'mvt-11',
      idOrg: org1,
      idProduit: 'prd-6',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -12,
      dateMvt: ago1,
      motif: 'Vente VNT-0003',
      sourceType: 'vente',
      sourceId: 'vnt-3',
    },
    // Today's sales for immediate dashboard life
    {
      idMvt: 'mvt-12',
      idOrg: org1,
      idProduit: 'prd-1',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -5,
      dateMvt: now0,
      motif: 'Vente VNT-0004',
      sourceType: 'vente',
      sourceId: 'vnt-4',
    },
    {
      idMvt: 'mvt-13',
      idOrg: org1,
      idProduit: 'prd-2',
      idUser: 'usr-emp-1',
      type: 'sortie_vente',
      quantite: -6,
      dateMvt: now0,
      motif: 'Vente VNT-0004',
      sourceType: 'vente',
      sourceId: 'vnt-4',
    },
    {
      idMvt: 'mvt-14',
      idOrg: org1,
      idProduit: 'prd-5',
      idUser: 'usr-patron-1',
      type: 'sortie_vente',
      quantite: -4,
      dateMvt: now0,
      motif: 'Vente VNT-0005',
      sourceType: 'vente',
      sourceId: 'vnt-5',
    },
    // Org 2 movements
    {
      idMvt: 'mvt-s1',
      idOrg: org2,
      idProduit: 'prd-s1',
      idUser: 'usr-patron-2',
      type: 'entree_ajout',
      quantite: 28,
      dateMvt: ago5,
      motif: 'Stock initial',
      sourceType: 'ajout',
      sourceId: 'aj-s1',
    },
    {
      idMvt: 'mvt-s2',
      idOrg: org2,
      idProduit: 'prd-s2',
      idUser: 'usr-patron-2',
      type: 'entree_ajout',
      quantite: 5,
      dateMvt: ago5,
      motif: 'Stock initial',
      sourceType: 'ajout',
      sourceId: 'aj-s1',
    },
    {
      idMvt: 'mvt-s3',
      idOrg: org2,
      idProduit: 'prd-s1',
      idUser: 'usr-emp-2',
      type: 'sortie_vente',
      quantite: -6,
      dateMvt: now0,
      motif: 'Vente VNT-0001',
      sourceType: 'vente',
      sourceId: 'vnt-s1',
    },
  ];

  const ajouts: AjoutMarchandise[] = [
    {
      idAjout: 'aj-1',
      idOrg: org1,
      idFour: 'four-1',
      idUser: 'usr-patron-1',
      dateAjout: ago8,
      total: 724500,
      note: 'Réception initiale de la boutique',
      lignes: [
        { idLigne: 'la-1', idAjout: 'aj-1', idProduit: 'prd-1', quantite: 25, prixAchat: 17500 },
        { idLigne: 'la-2', idAjout: 'aj-1', idProduit: 'prd-2', quantite: 30, prixAchat: 5300 },
        { idLigne: 'la-3', idAjout: 'aj-1', idProduit: 'prd-3', quantite: 40, prixAchat: 3200 },
      ],
    },
  ];

  const ventes: Vente[] = [
    {
      idVente: 'vnt-1',
      idOrg: org1,
      idClient: 'cli-2',
      idUser: 'usr-emp-1',
      numero: 'VNT-0001',
      dateVente: ago3,
      total: 451500,
      statut: 'credit',
      lignes: [
        { idLigne: 'lv-1', idVente: 'vnt-1', idProduit: 'prd-1', quantite: 14, prixUnitaire: 24000 },
        { idLigne: 'lv-2', idVente: 'vnt-1', idProduit: 'prd-2', quantite: 15, prixUnitaire: 7700 },
      ],
      paiements: [
        { idPaiement: 'pay-1', idVente: 'vnt-1', montant: 171500, mode: 'mobile_money', datePaiement: ago3 },
      ],
    },
    {
      idVente: 'vnt-2',
      idOrg: org1,
      idClient: null,
      idUser: 'usr-emp-1',
      numero: 'VNT-0002',
      dateVente: ago2,
      total: 89200,
      statut: 'payee',
      lignes: [
        { idLigne: 'lv-3', idVente: 'vnt-2', idProduit: 'prd-4', quantite: 18, prixUnitaire: 2400 },
        { idLigne: 'lv-4', idVente: 'vnt-2', idProduit: 'prd-3', quantite: 10, prixUnitaire: 4600 },
      ],
      paiements: [
        { idPaiement: 'pay-2', idVente: 'vnt-2', montant: 89200, mode: 'especes', datePaiement: ago2 },
      ],
    },
    {
      idVente: 'vnt-3',
      idOrg: org1,
      idClient: 'cli-1',
      idUser: 'usr-emp-1',
      numero: 'VNT-0003',
      dateVente: ago1,
      total: 54000,
      statut: 'credit',
      lignes: [
        { idLigne: 'lv-5', idVente: 'vnt-3', idProduit: 'prd-6', quantite: 12, prixUnitaire: 4500 },
      ],
      paiements: [],
    },
    {
      idVente: 'vnt-4',
      idOrg: org1,
      idClient: 'cli-3',
      idUser: 'usr-emp-1',
      numero: 'VNT-0004',
      dateVente: now0,
      total: 166200,
      statut: 'payee',
      lignes: [
        { idLigne: 'lv-6', idVente: 'vnt-4', idProduit: 'prd-1', quantite: 5, prixUnitaire: 24000 },
        { idLigne: 'lv-7', idVente: 'vnt-4', idProduit: 'prd-2', quantite: 6, prixUnitaire: 7700 },
      ],
      paiements: [
        { idPaiement: 'pay-3', idVente: 'vnt-4', montant: 166200, mode: 'mobile_money', datePaiement: now0 },
      ],
    },
    {
      idVente: 'vnt-5',
      idOrg: org1,
      idClient: null,
      idUser: 'usr-patron-1',
      numero: 'VNT-0005',
      dateVente: now0,
      total: 24800,
      statut: 'payee',
      lignes: [
        { idLigne: 'lv-8', idVente: 'vnt-5', idProduit: 'prd-5', quantite: 4, prixUnitaire: 6200 },
      ],
      paiements: [
        { idPaiement: 'pay-4', idVente: 'vnt-5', montant: 24800, mode: 'especes', datePaiement: now0 },
      ],
    },
    {
      idVente: 'vnt-s1',
      idOrg: org2,
      idClient: 'cli-s1',
      idUser: 'usr-emp-2',
      numero: 'VNT-0001',
      dateVente: now0,
      total: 57000,
      statut: 'payee',
      lignes: [
        { idLigne: 'lv-s1', idVente: 'vnt-s1', idProduit: 'prd-s1', quantite: 6, prixUnitaire: 9500 },
      ],
      paiements: [
        { idPaiement: 'pay-s1', idVente: 'vnt-s1', montant: 57000, mode: 'especes', datePaiement: now0 },
      ],
    },
  ];

  const dettes: Dette[] = [
    {
      idDette: 'det-1',
      idOrg: org1,
      idClient: 'cli-2',
      idVente: 'vnt-1',
      idUser: 'usr-emp-1',
      montantInitial: 280000,
      dateLimite: dateOnlyDaysOffset(-4), // Overdue!
      note: 'Reste commande riz et huile',
      creeLe: ago3,
      remboursements: [
        {
          idRemb: 'rmb-1',
          idDette: 'det-1',
          idUser: 'usr-patron-1',
          montant: 98000,
          mode: 'mobile_money',
          dateRemb: ago1,
        },
      ],
    },
    {
      idDette: 'det-2',
      idOrg: org1,
      idClient: 'cli-1',
      idVente: 'vnt-3',
      idUser: 'usr-emp-1',
      montantInitial: 54000,
      dateLimite: dateOnlyDaysOffset(6),
      note: '12 boîtes de lait concentré',
      creeLe: ago1,
      remboursements: [],
    },
    {
      idDette: 'det-3',
      idOrg: org1,
      idClient: 'cli-3',
      idVente: null,
      idUser: 'usr-patron-1',
      montantInitial: 118000,
      dateLimite: dateOnlyDaysOffset(-1),
      note: 'Solde ancien carnet de caisse',
      creeLe: ago8,
      remboursements: [
        {
          idRemb: 'rmb-2',
          idDette: 'det-3',
          idUser: 'usr-emp-1',
          montant: 118000,
          mode: 'especes',
          dateRemb: ago2,
        },
      ],
    },
    {
      idDette: 'det-s1',
      idOrg: org2,
      idClient: 'cli-s1',
      idVente: null,
      idUser: 'usr-patron-2',
      montantInitial: 180000,
      dateLimite: dateOnlyDaysOffset(10),
      note: 'Avance fourniture atelier',
      creeLe: ago3,
      remboursements: [
        {
          idRemb: 'rmb-s1',
          idDette: 'det-s1',
          idUser: 'usr-patron-2',
          montant: 56000,
          mode: 'virement',
          dateRemb: ago1,
        },
      ],
    },
  ];

  const inventaires: Inventaire[] = [];

  const audit: JournalAudit[] = [
    {
      idAudit: 'aud-1',
      idOrg: org1,
      idUser: 'usr-patron-1',
      action: 'Création produit',
      ancien: '—',
      nouveau: 'PRD-000001 · Riz parfumé 5 kg',
      dateAction: ago8,
    },
    {
      idAudit: 'aud-2',
      idOrg: org1,
      idUser: 'usr-patron-1',
      action: 'Remboursement dette',
      ancien: 'Boulangerie Le Matin : reste 280 000 FC',
      nouveau: 'Remboursé 98 000 FC · reste 182 000 FC',
      dateAction: ago1,
    },
    {
      idAudit: 'aud-3',
      idOrg: org1,
      idUser: 'usr-emp-1',
      action: 'Vente enregistrée',
      ancien: '—',
      nouveau: 'VNT-0004 · 166 200 FC (Mobile Money)',
      dateAction: now0,
    },
  ];

  return {
    organisations,
    utilisateurs,
    licences,
    categories,
    conditionnements,
    produits,
    fournisseurs,
    clients,
    ajouts,
    ventes,
    dettes,
    inventaires,
    mouvements,
    audit,
    conversations: {
      [org1]: [
        {
          idMsg: 'msg-welcome-1',
          role: 'assistant',
          texte:
            'Bonjour. Je suis l’assistant Optimus Max. Je consulte vos données réelles de stock, ventes et dettes en lecture seule — sans jamais estimer de chiffres. Que souhaitez-vous vérifier ?',
          dateMsg: ago1,
          outilsUtilises: [],
        },
      ],
      [org2]: [],
    },
    productSeqByOrg: {
      [org1]: 6,
      [org2]: 2,
    },
    saleSeqByOrg: {
      [org1]: 5,
      [org2]: 1,
    },
  };
}

let cachedDb: DatabaseState | null = null;

export function loadDb(): DatabaseState {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      // Migrate legacy USD seed data to Congolese Franc (CDF) while preserving adminAccount
      const hasLegacyUsd = parsed.organisations?.some((o) => o.devise !== 'CDF');
      if (hasLegacyUsd) {
        const migrated = createSeedDatabase();
        if (parsed.adminAccount) {
          migrated.adminAccount = parsed.adminAccount;
        }
        saveDb(migrated);
        return migrated;
      }
      // Normalize any legacy CDF-denominated subscription payments back to USD ($48 Pro / $84 Pro+Max)
      let normalizedSubscriptions = false;
      for (const lic of parsed.licences ?? []) {
        for (const pay of lic.paiements ?? []) {
          if (pay.montantUsd >= 1000) {
            if (pay.montantUsd === 234000 || pay.periode?.includes('Max')) {
              pay.montantUsd = 84;
            } else if (pay.montantUsd === 132000) {
              pay.montantUsd = 48;
            } else {
              pay.montantUsd = Math.max(1, Math.round(pay.montantUsd / 2750));
            }
            normalizedSubscriptions = true;
          }
        }
      }
      if (normalizedSubscriptions) {
        saveDb(parsed);
      }
      cachedDb = parsed;
      return cachedDb;
    }
  } catch (err) {
    console.warn('Lecture du store local impossible, réinitialisation:', err);
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseState): void {
  cachedDb = db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Erreur sauvegarde store local:', err);
  }
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function resetDb(): DatabaseState {
  const existing = loadDb();
  const db = createSeedDatabase();
  if (existing.adminAccount) {
    db.adminAccount = existing.adminAccount;
  }
  saveDb(db);
  return db;
}

export function computeProductStock(db: DatabaseState, idOrg: string, idProduit: string): number {
  return db.mouvements
    .filter((m) => m.idOrg === idOrg && m.idProduit === idProduit)
    .reduce((sum, m) => sum + m.quantite, 0);
}

export function deriveDebtView(
  dette: Dette,
  clientsMap: Map<string, Client>,
  usersMap: Map<string, Utilisateur>
): DetteView {
  const totalRembourse = roundMoney(dette.remboursements.reduce((s, r) => s + r.montant, 0));
  const reste = Math.max(0, roundMoney(dette.montantInitial - totalRembourse));
  const today = todayDateOnly();
  const enRetard = reste > 0 && dette.dateLimite < today;

  let statut: DetteStatut;
  if (reste === 0) {
    statut = 'soldee';
  } else if (enRetard) {
    statut = 'en_retard';
  } else if (totalRembourse > 0) {
    statut = 'partielle';
  } else {
    statut = 'ouverte';
  }

  const client = clientsMap.get(dette.idClient);
  const user = usersMap.get(dette.idUser);

  return {
    ...dette,
    clientNom: client?.nom ?? 'Client inconnu',
    clientTelephone: client?.telephone ?? '',
    userNom: user?.nom ?? 'Utilisateur',
    totalRembourse,
    reste,
    enRetard,
    statut,
  };
}

export function categoryCodePrefix(categoryName: string): string {
  const cleaned = categoryName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  return cleaned.slice(0, 3).padEnd(3, 'X');
}

export function nextProductCode(
  db: DatabaseState,
  idOrg: string,
  categoryName: string
): string {
  const prefix = categoryCodePrefix(categoryName);
  const regex = new RegExp(`^${prefix}(\\d+)$`);
  let maxNum = 0;
  for (const p of db.produits) {
    if (p.idOrg !== idOrg) continue;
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

export function nextSaleNumber(db: DatabaseState, idOrg: string): string {
  const current = (db.saleSeqByOrg[idOrg] ?? 0) + 1;
  db.saleSeqByOrg[idOrg] = current;
  return `VNT-${String(current).padStart(4, '0')}`;
}

export function recordAudit(
  db: DatabaseState,
  idOrg: string,
  idUser: string,
  action: string,
  ancien: string,
  nouveau: string
): void {
  db.audit.unshift({
    idAudit: makeId('aud'),
    idOrg,
    idUser,
    action,
    ancien,
    nouveau,
    dateAction: new Date().toISOString(),
  });
}

export function buildBootstrap(
  db: DatabaseState,
  idOrg: string,
  role: UserRole,
  currentUserId?: string
): WorkspaceBootstrap {
  const organisation = db.organisations.find((o) => o.idOrg === idOrg) ?? db.organisations[0];
  const orgStoredUsers = db.utilisateurs.filter((u) => u.idOrg === organisation.idOrg);
  const orgUsers = orgStoredUsers.map(sanitizeUser);
  const currentUser =
    (currentUserId ? orgUsers.find((u) => u.idUser === currentUserId) : undefined) ??
    orgUsers.find((u) => u.role === role && u.actif) ??
    orgUsers.find((u) => u.role === role) ??
    orgUsers[0];

  const licence = db.licences.find((l) => l.idOrg === organisation.idOrg)!;
  const categories = db.categories.filter((c) => c.idOrg === organisation.idOrg);
  const catMap = new Map(categories.map((c) => [c.idCat, c.nom]));
  const fournisseurs = db.fournisseurs.filter((f) => f.idOrg === organisation.idOrg);
  const usersMap = new Map(db.utilisateurs.map((u) => [u.idUser, sanitizeUser(u)]));
  const orgClients = db.clients.filter((c) => c.idOrg === organisation.idOrg);
  const clientsMap = new Map(orgClients.map((c) => [c.idClient, c]));

  const isPatron = currentUser.role === 'patron';

  const rawProduits = db.produits.filter((p) => p.idOrg === organisation.idOrg);
  const prodMap = new Map(rawProduits.map((p) => [p.idProduit, p]));

  const produits: ProduitView[] = rawProduits.map((p) => {
    const stock = computeProductStock(db, organisation.idOrg, p.idProduit);
    const base: ProduitView = {
      idProduit: p.idProduit,
      idOrg: p.idOrg,
      idCat: p.idCat,
      codeProduit: p.codeProduit,
      nom: p.nom,
      uniteBase: p.uniteBase,
      prixVente: p.prixVente,
      seuilAlerte: p.seuilAlerte,
      actif: p.actif,
      categorieNom: catMap.get(p.idCat) ?? 'Général',
      stock,
      stockBas: stock <= p.seuilAlerte,
      conditionnements: db.conditionnements.filter((c) => c.idProduit === p.idProduit),
    };
    if (isPatron) {
      base.prixAchat = p.prixAchat;
      base.margeUnitaire = roundMoney(p.prixVente - p.prixAchat);
      base.margePct = p.prixVente > 0 ? roundMoney(((p.prixVente - p.prixAchat) / p.prixVente) * 100) : 0;
    }
    return base;
  });

  const dettes: DetteView[] = db.dettes
    .filter((d) => d.idOrg === organisation.idOrg)
    .sort((a, b) => b.creeLe.localeCompare(a.creeLe))
    .map((d) => deriveDebtView(d, clientsMap, usersMap));

  const clients: ClientView[] = orgClients.map((c) => {
    const clientDettes = dettes.filter((d) => d.idClient === c.idClient && d.reste > 0);
    return {
      ...c,
      totalDu: roundMoney(clientDettes.reduce((s, d) => s + d.reste, 0)),
      nbDettesOuvertes: clientDettes.length,
    };
  });

  const mouvements: MouvementView[] = db.mouvements
    .filter((m) => m.idOrg === organisation.idOrg)
    .sort((a, b) => b.dateMvt.localeCompare(a.dateMvt))
    .map((m) => {
      const p = prodMap.get(m.idProduit);
      return {
        ...m,
        produitNom: p?.nom ?? 'Produit supprimé',
        codeProduit: p?.codeProduit ?? '—',
        userNom: usersMap.get(m.idUser)?.nom ?? 'Utilisateur',
      };
    });

  const fournisseursMap = new Map(fournisseurs.map((f) => [f.idFour, f]));

  const ajouts: AjoutView[] = isPatron
    ? (db.ajouts ?? [])
        .filter((a) => a.idOrg === organisation.idOrg)
        .sort((a, b) => b.dateAjout.localeCompare(a.dateAjout))
        .map((a) => ({
          ...a,
          fournisseurNom: a.idFour
            ? fournisseursMap.get(a.idFour)?.nom ?? 'Fournisseur'
            : 'Non précisé',
          userNom: usersMap.get(a.idUser)?.nom ?? 'Utilisateur',
          lignesDetail: a.lignes.map((l) => {
            const p = prodMap.get(l.idProduit);
            return {
              ...l,
              produitNom: p?.nom ?? 'Produit supprimé',
              codeProduit: p?.codeProduit ?? '—',
              categorieNom: p ? catMap.get(p.idCat) ?? 'Général' : '—',
              uniteBase: p?.uniteBase ?? 'unité',
            };
          }),
        }))
    : [];

  const purchaseStatsByProduct = new Map<string, { qty: number; totalCost: number }>();
  for (const a of db.ajouts ?? []) {
    if (a.idOrg !== organisation.idOrg) continue;
    for (const l of a.lignes) {
      const prev = purchaseStatsByProduct.get(l.idProduit) ?? { qty: 0, totalCost: 0 };
      prev.qty += l.quantite;
      prev.totalCost += l.quantite * l.prixAchat;
      purchaseStatsByProduct.set(l.idProduit, prev);
    }
  }
  const prodByCode = new Map(
    Array.from(prodMap.values()).map((p) => [p.codeProduit.trim().toUpperCase(), p])
  );
  const getUnitCost = (idProduit: string): number => {
    const stats = purchaseStatsByProduct.get(idProduit);
    if (stats && stats.qty > 0) return stats.totalCost / stats.qty;
    return prodMap.get(idProduit)?.prixAchat ?? 0;
  };

  const ventes: VenteView[] = db.ventes
    .filter((v) => v.idOrg === organisation.idOrg)
    .sort((a, b) => b.dateVente.localeCompare(a.dateVente))
    .map((v) => {
      const margeEstimee = roundMoney(
        v.lignes.reduce((sum, l) => {
          return sum + (l.prixUnitaire - getUnitCost(l.idProduit)) * l.quantite;
        }, 0)
      );
      const view: VenteView = {
        ...v,
        clientNom: v.idClient ? clientsMap.get(v.idClient)?.nom ?? 'Client' : 'Client comptoir',
        userNom: usersMap.get(v.idUser)?.nom ?? 'Utilisateur',
        lignesDetail: v.lignes.map((l) => {
          const p = prodMap.get(l.idProduit);
          return {
            ...l,
            produitNom: p?.nom ?? 'Produit supprimé',
            codeProduit: p?.codeProduit ?? '—',
            categorieNom: p ? catMap.get(p.idCat) ?? 'Général' : '—',
            uniteBase: p?.uniteBase ?? 'unité',
          };
        }),
      };
      if (isPatron) {
        view.margeEstimee = margeEstimee;
      }
      return view;
    });

  const inventaires: InventaireView[] = db.inventaires
    .filter((inv) => inv.idOrg === organisation.idOrg)
    .sort((a, b) => b.dateInv.localeCompare(a.dateInv))
    .map((inv) => ({
      ...inv,
      userNom: usersMap.get(inv.idUser)?.nom ?? 'Utilisateur',
      lignesDetail: inv.lignes.map((l) => {
        const p = prodMap.get(l.idProduit);
        return {
          ...l,
          produitNom: p?.nom ?? 'Produit',
          codeProduit: p?.codeProduit ?? '—',
          uniteBase: p?.uniteBase ?? 'unité',
        };
      }),
    }));

  const audit: JournalAuditView[] = db.audit
    .filter((a) => a.idOrg === organisation.idOrg)
    .sort((a, b) => b.dateAction.localeCompare(a.dateAction))
    .map((a) => ({
      ...a,
      userNom: usersMap.get(a.idUser)?.nom ?? 'Utilisateur',
    }));

  const today = todayDateOnly();
  const ventesJour = ventes.filter((v) => v.dateVente.slice(0, 10) === today);
  const ventesJourTotal = roundMoney(ventesJour.reduce((s, v) => s + v.total, 0));
  const dettesOuvertes = dettes.filter((d) => d.reste > 0);
  const dettesEnRetard = dettesOuvertes.filter((d) => d.enRetard);

  const summary: DashboardSummary = {
    ventesJourNombre: ventesJour.length,
    ventesJourTotal,
    produitsActifs: produits.filter((p) => p.actif).length,
    produitsStockBas: produits.filter((p) => p.actif && p.stockBas).length,
    dettesTotalReste: roundMoney(dettesOuvertes.reduce((s, d) => s + d.reste, 0)),
    dettesEnRetardCount: dettesEnRetard.length,
    dettesEnRetardTotal: roundMoney(dettesEnRetard.reduce((s, d) => s + d.reste, 0)),
    valeurStockVente: roundMoney(produits.reduce((s, p) => s + Math.max(0, p.stock) * p.prixVente, 0)),
  };

  if (isPatron) {
    let margeDettesJour = 0;
    let caDettesJour = 0;
    for (const d of dettes) {
      if (d.idVente !== null) continue;
      if (d.creeLe.slice(0, 10) !== today) continue;
      if (!Array.isArray(d.articles) || d.articles.length === 0) continue;
      for (const a of d.articles) {
        const matched =
          (a.idProduit ? prodMap.get(a.idProduit) : undefined) ??
          (a.codeProduit ? prodByCode.get(a.codeProduit.trim().toUpperCase()) : undefined);
        if (!matched) continue;
        const unitCost = getUnitCost(matched.idProduit);
        const lineRevenue = Number.isFinite(a.montantTotal)
          ? a.montantTotal
          : (a.prixUnitaire ?? 0) * a.quantite;
        caDettesJour += lineRevenue;
        margeDettesJour += lineRevenue - unitCost * a.quantite;
      }
    }

    const margeVentesJour = ventesJour.reduce((s, v) => s + (v.margeEstimee ?? 0), 0);
    const margeJour = roundMoney(margeVentesJour + margeDettesJour);
    const baseRevenueJour = ventesJourTotal + caDettesJour;
    summary.margeJour = margeJour;
    summary.tauxMargeJour = baseRevenueJour > 0 ? roundMoney((margeJour / baseRevenueJour) * 100) : 0;
    summary.valeurStockAchat = roundMoney(
      produits.reduce((s, p) => s + Math.max(0, p.stock) * getUnitCost(p.idProduit), 0)
    );
  }

  return {
    organisations: [organisation],
    organisation,
    utilisateurs: orgUsers,
    currentUser,
    licence,
    categories,
    fournisseurs,
    clients,
    produits,
    mouvements,
    ajouts,
    ventes,
    dettes,
    inventaires,
    audit: isPatron ? audit : audit.filter((a) => a.idUser === currentUser.idUser),
    messages: isPatron ? db.conversations[organisation.idOrg] ?? [] : [],
    summary,
  };
}

export function buildTeamDashboard(
  db: DatabaseState,
  admin: TeamSessionUser
): TeamDashboardData {
  const orgsMap = new Map(db.organisations.map((o) => [o.idOrg, o]));
  const usersMap = new Map(db.utilisateurs.map((u) => [u.idUser, u]));
  const clientsMap = new Map(db.clients.map((c) => [c.idClient, c]));

  const organisations: TeamOrgOverview[] = db.organisations.map((org) => {
    const licence = db.licences.find((l) => l.idOrg === org.idOrg)!;
    const orgDebts = db.dettes
      .filter((d) => d.idOrg === org.idOrg)
      .map((d) => deriveDebtView(d, clientsMap, usersMap));
    const revenuAbonnementUsd = roundMoney(
      licence.paiements.filter((p) => p.valide).reduce((s, p) => s + p.montantUsd, 0)
    );
    const patronRecord = db.utilisateurs.find(
      (u) => u.idOrg === org.idOrg && u.role === 'patron'
    );
    return {
      organisation: org,
      licence,
      nbUtilisateurs: db.utilisateurs.filter((u) => u.idOrg === org.idOrg).length,
      nbProduits: db.produits.filter((p) => p.idOrg === org.idOrg).length,
      nbVentes: db.ventes.filter((v) => v.idOrg === org.idOrg).length,
      dettesReste: roundMoney(orgDebts.reduce((s, d) => s + d.reste, 0)),
      revenuAbonnementUsd,
      patronNom: patronRecord?.nom ?? 'Non défini',
      patronEmail: patronRecord?.email,
      patronPasswordConfigured: Boolean(patronRecord?.passwordHash && patronRecord?.passwordSalt),
    };
  });

  const paiements: TeamPaymentRow[] = db.licences
    .flatMap((lic) =>
      lic.paiements.map((pay) => ({
        ...pay,
        idOrg: lic.idOrg,
        orgNom: orgsMap.get(lic.idOrg)?.nom ?? 'Organisation',
        saisiParNom: admin.nom,
      }))
    )
    .sort((a, b) => b.debut.localeCompare(a.debut));

  const audit: TeamAuditRow[] = [...db.audit]
    .sort((a, b) => b.dateAction.localeCompare(a.dateAction))
    .slice(0, 80)
    .map((a) => ({
      ...a,
      orgNom: orgsMap.get(a.idOrg)?.nom ?? 'Plateforme CAEX',
      userNom:
        a.idUser === admin.idAdmin || a.idUser.startsWith('adm-')
          ? `Équipe Optimus (${admin.nom})`
          : usersMap.get(a.idUser)?.nom ?? 'Utilisateur',
    }));

  const kpis = {
    totalOrganisations: organisations.length,
    licencesActives: organisations.filter((o) => o.licence.etat === 'active').length,
    licencesEssai: organisations.filter((o) => o.licence.etat === 'essai').length,
    licencesLectureSeule: organisations.filter(
      (o) => o.licence.etat === 'expiree' || o.licence.etat === 'annulee'
    ).length,
    revenusValidesUsd: roundMoney(paiements.filter((p) => p.valide).reduce((s, p) => s + p.montantUsd, 0)),
    requetesMaxMois: organisations.reduce((s, o) => s + o.licence.quotaMaxUtilise, 0),
    optionsMaxActives: organisations.filter((o) => o.licence.optionMax).length,
  };

  return {
    admin,
    kpis,
    organisations,
    paiements,
    audit,
  };
}

