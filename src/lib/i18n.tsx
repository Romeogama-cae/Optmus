import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Globe } from 'lucide-react';

export type AppLang = 'en' | 'fr' | 'kg' | 'sw' | 'ln' | 'lua';

export interface LangOption {
  code: AppLang;
  short: string;
  label: string;
}

export const LANG_OPTIONS: LangOption[] = [
  { code: 'fr', short: 'FR', label: 'Français' },
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'kg', short: 'KG', label: 'Kikongo' },
  { code: 'sw', short: 'SW', label: 'Kiswahili' },
  { code: 'ln', short: 'LN', label: 'Lingála' },
  { code: 'lua', short: 'LUA', label: 'Tshiluba' },
];

export interface TranslationDict {
  nav: {
    home: string;
    features: string;
    solutions: string;
    pricing: string;
    contact: string;
    login: string;
    register: string;
    mySpace: string;
    open: string;
    backHome: string;
  };
  hero: {
    line1: string;
    accent: string;
    subtitle: string;
    cta: string;
  };
  features: {
    kicker: string;
    titleBefore: string;
    titleAccent: string;
    intro: string;
    botKicker: string;
    botTitle: string;
    botBody: string;
    items: Array<{ num: string; title: string; desc: string }>;
  };
  solutions: {
    kicker: string;
    titleBefore: string;
    desc: string;
    cta: string;
    timeTitle: string;
    timeDesc: string;
    multiTitle: string;
    multiDesc: string;
  };
  roles: {
    kicker: string;
    titleBefore: string;
    titleAccent: string;
    patronTitle: string;
    patronIntro: string;
    patronBullets: string[];
    patronLogin: string;
    patronOpen: string;
    employeTitle: string;
    employeIntro: string;
    employeBullets: string[];
    employeLogin: string;
    employeOpen: string;
  };
  pricing: {
    title: string;
    subtitle: string;
    durations: {
      '1m': string;
      '3m': string;
      '6m': string;
      '12m': string;
    };
    noCommit: string;
    popular: string;
    per14Days: string;
    trialTitle: string;
    trialCta: string;
    trialBullets: string[];
    proTitle: string;
    proCta: string;
    proBullets: string[];
    proMaxTitle: string;
    proMaxCta: string;
    proMaxBullets: string[];
    sub1m: string;
    sub3mPro: string;
    sub6mPro: string;
    sub12mPro: string;
    sub3mProMax: string;
    sub6mProMax: string;
    sub12mProMax: string;
    prorataLead: string;
    prorataBody: string;
    prorataAmount: string;
    prorataTail: string;
  };
  newsletter: {
    title: string;
    subtitle: string;
    placeholder: string;
    cta: string;
    consent: string;
    errEmail: string;
    errConsent: string;
    okPrefix: string;
    okSuffix: string;
  };
  footer: {
    productOf: string;
    desc: string;
    colProduct: string;
    linkFeatures: string;
    linkPricing: string;
    linkAssistant: string;
    colInfo: string;
    chooseLanguage: string;
    terms: string;
    privacy: string;
    help: string;
    copyright: string;
  };
  info: {
    termsTitle: string;
    termsSub: string;
    termsUpdated: string;
    privacyTitle: string;
    privacySub: string;
    privacyUpdated: string;
    helpTitle: string;
    helpSub: string;
    helpUpdated: string;
    faqHeading: string;
    supportHeading: string;
    fullName: string;
    fullNamePh: string;
    shopName: string;
    shopNamePh: string;
    email: string;
    subject: string;
    message: string;
    messagePh: string;
    send: string;
    subjectOptions: string[];
  };
  auth: {
    loginTab: string;
    registerTab: string;
    loginTitle: string;
    registerTitle: string;
    teamLoginTitle: string;
    teamSetupTitle: string;
    email: string;
    password: string;
    fullName: string;
    shopName: string;
    phone: string;
    signIn: string;
    createAccount: string;
    teamPrompt: string;
    shopType: string;
    checking: string;
    loginSubtitle: string;
    registerSubtitle: string;
    noAccount: string;
    hasAccount: string;
  };
  workspace: {
    dashboard: string;
    products: string;
    sales: string;
    purchases: string;
    debts: string;
    inventory: string;
    assistant: string;
    admin: string;
    profile: string;
    home: string;
    logout: string;
    trialLabel: string;
    patronRole: string;
    employeRole: string;
    switchToDark: string;
    switchToLight: string;
    openingWorkspace: string;
  };
}

const FR: TranslationDict = {
  nav: {
    home: 'Accueil',
    features: 'Fonctionnalités',
    solutions: 'Solutions',
    pricing: 'Tarifs',
    contact: 'Contact',
    login: 'Se connecter',
    register: 'S’inscrire',
    mySpace: 'Mon espace',
    open: 'Ouvrir',
    backHome: 'Retour à l’accueil',
  },
  hero: {
    line1: 'Gérez. Vendez.',
    accent: 'Développez.',
    subtitle:
      'Optimus est le logiciel tout-en-un de gestion de stock, dettes clients et suivi en temps réel conçu par CAEX pour les petits commerces.',
    cta: 'Découvrir Optimus',
  },
  features: {
    kicker: 'Nos fonctionnalités',
    titleBefore: 'Tout ce qu’il vous faut pour ',
    titleAccent: 'réussir',
    intro:
      'Des outils clairs et connectés pour suivre vos marchandises, vos ventes et vos dettes sans erreur de calcul.',
    botKicker: 'Optimus · Assistant intégré',
    botTitle: 'Optimus répond avec vos vrais chiffres',
    botBody:
      'Posez vos questions en français sur les ventes du jour, les ruptures à prévoir ou les dettes en retard : chaque réponse est lue directement sur la base de votre boutique.',
    items: [
      {
        num: '01',
        title: 'Suivi du stock en temps réel',
        desc: 'Chaque entrée (ajout de marchandises) et chaque sortie (vente, perte, casse) met automatiquement le stock à jour pour savoir à tout moment ce que vous avez vraiment.',
      },
      {
        num: '02',
        title: 'Alertes de réapprovisionnement',
        desc: 'Un seuil défini par produit vous signale quand il faut racheter afin d’éviter aussi bien les ruptures que les achats en trop.',
      },
      {
        num: '03',
        title: 'Traçabilité',
        desc: 'Chaque mouvement conserve la date, l’utilisateur, la quantité et le motif, ce qui permet de repérer les pertes et les vols et de disposer d’une preuve en cas de litige.',
      },
      {
        num: '04',
        title: 'Inventaire et contrôle des écarts',
        desc: 'Comparez facilement le stock compté au stock enregistré pour repérer les différences et les corriger proprement avec un motif.',
      },
      {
        num: '05',
        title: 'Rapports et valorisation',
        desc: 'Consultez la valeur du stock, les produits les plus vendus, ceux qui dorment, vos marges et le résumé du jour pour décider quoi acheter et calculer votre vrai bénéfice.',
      },
    ],
  },
  solutions: {
    kicker: 'Boutiques · Pharmacies · Alimentations et bien d’autres',
    titleBefore: 'Pilotez votre entreprise avec ',
    desc: 'Conçu pour les boutiques, pharmacies, alimentations et bien d’autres : stock recalculé par journal, remboursements vérifiés et marges visibles uniquement par le patron.',
    cta: 'Découvrir les solutions',
    timeTitle: 'Gain de temps',
    timeDesc: 'Enregistrez ventes et entrées de stock en quelques secondes.',
    multiTitle: 'Multi-commerces',
    multiDesc: 'Un seul serveur avec isolation stricte par organisation.',
  },
  roles: {
    kicker: 'Espaces séparés',
    titleBefore: 'Conçu pour chaque ',
    titleAccent: 'rôle',
    patronTitle: 'Patron',
    patronIntro: 'Le patron peut :',
    patronBullets: [
      'Créer, modifier et désactiver produits, catégories, prix d’achat et de vente, seuils d’alerte.',
      'Ajouter des marchandises (réservé au patron).',
      'Voir les marges, les prix d’achat et le bénéfice estimé.',
      'Annuler une vente, accorder une remise, corriger ou annuler une dette.',
      'Valider ou refuser les écarts d’inventaire.',
      'Créer et désactiver les comptes employés.',
      'Exporter les données, voir l’abonnement, utiliser l’assistant Optimus si l’offre ProMax est active.',
      'Faire aussi tout ce que fait l’employé.',
    ],
    patronLogin: 'Connexion Patron',
    patronOpen: 'Accéder à l’espace Patron',
    employeTitle: 'Employé',
    employeIntro: 'L’employé peut seulement :',
    employeBullets: [
      'Enregistrer des ventes aux prix fixés par le patron, sans remise, et partager le reçu.',
      'Enregistrer une dette (débiteur, montant, reste, date limite) et un remboursement.',
      'Compter le stock lors d’un inventaire et l’envoyer au patron.',
      'Consulter les produits avec quantités et prix de vente, sans prix d’achat ni marges.',
      'Consulter le résumé du jour sans marge ni bénéfice.',
    ],
    employeLogin: 'Connexion Employé',
    employeOpen: 'Accéder au comptoir',
  },
  pricing: {
    title: 'Tarifs simples et transparents',
    subtitle:
      'Changez la durée pour afficher les tarifs correspondants ($). Essai gratuit de 14 jours avec toutes les fonctions Pro et un quota limité à l’assistant Optimus.',
    durations: {
      '1m': '1 mois',
      '3m': '3 mois',
      '6m': '6 mois',
      '12m': '12 mois',
    },
    noCommit: 'Sans engagement',
    popular: 'Populaire',
    per14Days: '/ 14 jours',
    trialTitle: 'Essai gratuit',
    trialCta: 'Commencer',
    trialBullets: [
      'Toutes les fonctions Pro incluses',
      'Quota limité à l’assistant Optimus',
      'Ventes comptant et à crédit',
      'Gestion des dettes clients',
      'Inventaires et exports CSV',
    ],
    proTitle: 'Pro',
    proCta: 'Choisir Pro',
    proBullets: [
      'Stock par journal et codes PRD',
      'Ventes comptant et à crédit',
      'Dettes et remboursements clients',
      'Comptes Patron et Employés séparés',
      'Inventaires et contrôle des écarts',
      'Audit complet et exports CSV',
    ],
    proMaxTitle: 'ProMax',
    proMaxCta: 'Choisir ProMax',
    proMaxBullets: [
      'Toutes les fonctions de Pro',
      'Assistant Optimus intégré',
      'Lecture directe des vrais chiffres',
      'Alertes de stock et ruptures',
      'Suivi des ventes et dettes en français',
      'Mise à niveau prorata (2,50 $/mois)',
    ],
    sub1m: 'Sans engagement',
    sub3mPro: 'Soit ~4,50 $ / mois',
    sub6mPro: 'Soit ~4,08 $ / mois',
    sub12mPro: 'Soit ~3,50 $ / mois · économie de 24 $',
    sub3mProMax: 'Soit ~7,83 $ / mois',
    sub6mProMax: 'Soit ~6,92 $ / mois',
    sub12mProMax: 'Soit ~6 $ / mois · économie de 36 $',
    prorataLead: 'Mise à niveau (Pro annuel → ProMax) :',
    prorataBody: 'facturation au prorata de',
    prorataAmount: '2,50 $ par mois restant',
    prorataTail: 'jusqu’à l’échéance.',
  },
  newsletter: {
    title: 'Restez informé des avancées d’Optimus',
    subtitle:
      'Recevez les mises à jour du projet CAEX, la disponibilité du paiement Mobile Money et l’ouverture des nouveaux comptes.',
    placeholder: 'Votre adresse e-mail',
    cta: 'S’inscrire',
    consent: 'J’accepte de recevoir les communications du projet Optimus (CAEX).',
    errEmail: 'Veuillez saisir une adresse e-mail valide.',
    errConsent: 'Confirmez la case d’acceptation pour recevoir les actualités d’Optimus.',
    okPrefix: 'Merci, l’adresse ',
    okSuffix: ' est bien enregistrée pour suivre le lancement d’Optimus.',
  },
  footer: {
    productOf: 'Produit de CAEX',
    desc: 'Solution de gestion de stock, ventes et suivi en temps réel conçue pour les commerces de toutes tailles. Fiable, simple et sécurisée pour chaque équipe.',
    colProduct: 'Produit',
    linkFeatures: 'Fonctionnalités',
    linkPricing: 'Tarifs Pro & ProMax',
    linkAssistant: 'Assistant Optimus',
    colInfo: 'Informations',
    chooseLanguage: 'Choisir une langue',
    terms: 'Conditions générales',
    privacy: 'Politique de confidentialité',
    help: 'Aide et assistance',
    copyright: '© 2026 Optimus — Produit de CAEX. Tous droits réservés.',
  },
  info: {
    termsTitle: 'Conditions générales',
    termsSub: 'Cadre d’utilisation du logiciel Optimus, produit de CAEX.',
    termsUpdated: 'Dernière mise à jour : décembre 2026',
    privacyTitle: 'Politique de confidentialité',
    privacySub: 'Protection, confidentialité et sécurité des données de votre commerce.',
    privacyUpdated: 'Dernière mise à jour : décembre 2026',
    helpTitle: 'Aide et assistance',
    helpSub: 'Réponses claires et accompagnement pour votre équipe.',
    helpUpdated: 'Support Optimus · Produit de CAEX',
    faqHeading: 'Questions fréquentes',
    supportHeading: 'Contacter l’assistance Optimus',
    fullName: 'Nom complet',
    fullNamePh: 'Votre nom',
    shopName: 'Nom du commerce (optionnel)',
    shopNamePh: 'Ex. Boutique Kivu',
    email: 'Adresse e-mail',
    subject: 'Sujet',
    message: 'Votre message',
    messagePh: 'Décrivez votre question ou le problème rencontré...',
    send: 'Envoyer la demande',
    subjectOptions: [
      'Activation Pro / ProMax',
      'Accès ou mot de passe',
      'Stock, ventes ou articles',
      'Autre demande',
    ],
  },
  auth: {
    loginTab: 'Connexion',
    registerTab: 'Créer un compte',
    loginTitle: 'Connexion',
    registerTitle: 'Inscription',
    teamLoginTitle: 'Console Équipe CAEX',
    teamSetupTitle: 'Configuration Administrateur',
    email: 'Adresse e-mail',
    password: 'Mot de passe',
    fullName: 'Nom complet',
    shopName: 'Nom du commerce',
    phone: 'Téléphone',
    signIn: 'Se connecter',
    createAccount: 'Créer mon compte',
    teamPrompt: 'Membre de l’équipe Optimus (CAEX) ?',
    shopType: 'Type de commerce',
    checking: 'Vérification...',
    loginSubtitle: 'Heureux de vous revoir, connectez-vous à votre espace.',
    registerSubtitle: 'Créez votre boutique avec 14 jours d’essai gratuit.',
    noAccount: 'Vous n’avez pas de compte ?',
    hasAccount: 'Déjà un compte ?',
  },
  workspace: {
    dashboard: 'Tableau de bord',
    products: 'Marchandises',
    sales: 'Ventes',
    purchases: 'Achats',
    debts: 'Dettes',
    inventory: 'Inventaire',
    assistant: 'Assistant Optimus',
    admin: 'Équipe & licence',
    profile: 'Profil',
    home: 'Accueil',
    logout: 'Déconnexion',
    trialLabel: 'Essai gratuit (14 jours)',
    patronRole: 'Patron',
    employeRole: 'Employé',
    switchToDark: 'Passer au thème sombre',
    switchToLight: 'Passer au thème clair',
    openingWorkspace: 'Ouverture de votre espace…',
  },
};

const EN: TranslationDict = {
  nav: {
    home: 'Home',
    features: 'Features',
    solutions: 'Solutions',
    pricing: 'Pricing',
    contact: 'Contact',
    login: 'Log in',
    register: 'Sign up',
    mySpace: 'My workspace',
    open: 'Open',
    backHome: 'Back to home',
  },
  hero: {
    line1: 'Manage. Sell.',
    accent: 'Grow.',
    subtitle:
      'Optimus is the all-in-one software for inventory, customer debts, and real-time tracking built by CAEX for small businesses.',
    cta: 'Discover Optimus',
  },
  features: {
    kicker: 'Our features',
    titleBefore: 'Everything you need to ',
    titleAccent: 'succeed',
    intro:
      'Clear, connected tools to track your stock, sales, and customer debts with zero calculation errors.',
    botKicker: 'Optimus · Built-in assistant',
    botTitle: 'Optimus answers with your real figures',
    botBody:
      'Ask questions about daily sales, upcoming stockouts, or overdue debts: every answer is read directly from your store database.',
    items: [
      {
        num: '01',
        title: 'Real-time stock tracking',
        desc: 'Every stock entry (new goods) and exit (sale, loss, damage) automatically updates inventory so you always know what you truly have.',
      },
      {
        num: '02',
        title: 'Restocking alerts',
        desc: 'A per-product threshold notifies you when it is time to reorder, preventing both stockouts and overstocking.',
      },
      {
        num: '03',
        title: 'Traceability',
        desc: 'Every movement records the date, user, quantity, and reason, making it easy to spot losses or theft and keep proof in case of dispute.',
      },
      {
        num: '04',
        title: 'Inventory and discrepancy control',
        desc: 'Easily compare counted stock with recorded stock to spot differences and adjust them properly with a reason.',
      },
      {
        num: '05',
        title: 'Reports and valuation',
        desc: 'View stock value, best-selling products, slow movers, margins, and daily summaries to decide what to buy and calculate real profit.',
      },
    ],
  },
  solutions: {
    kicker: 'Shops · Pharmacies · Grocery stores and more',
    titleBefore: 'Run your business with ',
    desc: 'Built for shops, pharmacies, grocery stores, and more: ledger-based stock, verified repayments, and margins visible only to the owner.',
    cta: 'Explore solutions',
    timeTitle: 'Save time',
    timeDesc: 'Record sales and stock entries in seconds.',
    multiTitle: 'Multi-store',
    multiDesc: 'A single server with strict isolation per business.',
  },
  roles: {
    kicker: 'Separate workspaces',
    titleBefore: 'Built for every ',
    titleAccent: 'role',
    patronTitle: 'Owner',
    patronIntro: 'The owner can:',
    patronBullets: [
      'Create, edit, and deactivate products, categories, purchase and sale prices, and alert thresholds.',
      'Add incoming goods (owner only).',
      'View margins, purchase prices, and estimated profit.',
      'Cancel a sale, grant a discount, correct or cancel a debt.',
      'Approve or reject inventory discrepancies.',
      'Create and deactivate employee accounts.',
      'Export data, view subscription status, and use the Optimus assistant when ProMax is active.',
      'Also do everything an employee can do.',
    ],
    patronLogin: 'Owner login',
    patronOpen: 'Open Owner space',
    employeTitle: 'Employee',
    employeIntro: 'The employee can only:',
    employeBullets: [
      'Record sales at owner-set prices, without discounts, and share the receipt.',
      'Record a debt (debtor, amount, balance, due date) and repayments.',
      'Count stock during an inventory and submit it to the owner.',
      'View products with quantities and sale prices, without purchase prices or margins.',
      'View the daily summary without margins or profit.',
    ],
    employeLogin: 'Employee login',
    employeOpen: 'Open counter',
  },
  pricing: {
    title: 'Simple, transparent pricing',
    subtitle:
      'Switch duration to see the matching price ($). 14-day free trial with all Pro features and a limited quota for the Optimus assistant.',
    durations: {
      '1m': '1 month',
      '3m': '3 months',
      '6m': '6 months',
      '12m': '12 months',
    },
    noCommit: 'No commitment',
    popular: 'Popular',
    per14Days: '/ 14 days',
    trialTitle: 'Free trial',
    trialCta: 'Get started',
    trialBullets: [
      'All Pro features included',
      'Limited Optimus assistant quota',
      'Cash and credit sales',
      'Customer debt tracking',
      'Inventories and CSV exports',
    ],
    proTitle: 'Pro',
    proCta: 'Choose Pro',
    proBullets: [
      'Ledger stock & PRD codes',
      'Cash and credit sales',
      'Customer debts & repayments',
      'Separate Owner & Employee accounts',
      'Inventories & discrepancy checks',
      'Full audit log & CSV exports',
    ],
    proMaxTitle: 'ProMax',
    proMaxCta: 'Choose ProMax',
    proMaxBullets: [
      'All Pro features',
      'Built-in Optimus assistant',
      'Reads your real store data',
      'Stock & shortage alerts',
      'Sales and debt insights',
      'Prorated upgrade ($2.50/month)',
    ],
    sub1m: 'No commitment',
    sub3mPro: 'Approx. $4.50 / month',
    sub6mPro: 'Approx. $4.08 / month',
    sub12mPro: 'Approx. $3.50 / month · save $24',
    sub3mProMax: 'Approx. $7.83 / month',
    sub6mProMax: 'Approx. $6.92 / month',
    sub12mProMax: 'Approx. $6 / month · save $36',
    prorataLead: 'Upgrade (annual Pro → ProMax):',
    prorataBody: 'prorated billing at',
    prorataAmount: '$2.50 per remaining month',
    prorataTail: 'until renewal.',
  },
  newsletter: {
    title: 'Stay updated on Optimus progress',
    subtitle:
      'Receive CAEX project updates, Mobile Money payment availability, and new account openings.',
    placeholder: 'Your email address',
    cta: 'Subscribe',
    consent: 'I agree to receive updates from the Optimus project (CAEX).',
    errEmail: 'Please enter a valid email address.',
    errConsent: 'Please confirm the consent box to receive Optimus updates.',
    okPrefix: 'Thank you, ',
    okSuffix: ' has been registered to follow the launch of Optimus.',
  },
  footer: {
    productOf: 'A CAEX product',
    desc: 'Inventory, sales, and real-time tracking software designed for businesses of all sizes. Reliable, simple, and secure for every team.',
    colProduct: 'Product',
    linkFeatures: 'Features',
    linkPricing: 'Pro & ProMax pricing',
    linkAssistant: 'Optimus assistant',
    colInfo: 'Information',
    chooseLanguage: 'Choose a language',
    terms: 'Terms and conditions',
    privacy: 'Privacy policy',
    help: 'Help & support',
    copyright: '© 2026 Optimus — A CAEX product. All rights reserved.',
  },
  info: {
    termsTitle: 'Terms and conditions',
    termsSub: 'Terms of use for Optimus software, a CAEX product.',
    termsUpdated: 'Last updated: December 2026',
    privacyTitle: 'Privacy policy',
    privacySub: 'Protection, confidentiality, and security of your business data.',
    privacyUpdated: 'Last updated: December 2026',
    helpTitle: 'Help & support',
    helpSub: 'Clear answers and guidance for your team.',
    helpUpdated: 'Optimus Support · A CAEX product',
    faqHeading: 'Frequently asked questions',
    supportHeading: 'Contact Optimus support',
    fullName: 'Full name',
    fullNamePh: 'Your name',
    shopName: 'Business name (optional)',
    shopNamePh: 'e.g. Kivu Shop',
    email: 'Email address',
    subject: 'Subject',
    message: 'Your message',
    messagePh: 'Describe your question or the issue encountered...',
    send: 'Send request',
    subjectOptions: [
      'Pro / ProMax activation',
      'Access or password',
      'Stock, sales, or products',
      'Other request',
    ],
  },
  auth: {
    loginTab: 'Log in',
    registerTab: 'Create account',
    loginTitle: 'Store login',
    registerTitle: 'Create a business account',
    teamLoginTitle: 'CAEX Team Console',
    teamSetupTitle: 'Administrator setup',
    email: 'Email address',
    password: 'Password',
    fullName: 'Full name',
    shopName: 'Business name',
    phone: 'Phone',
    signIn: 'Log in',
    createAccount: 'Create my account',
    teamPrompt: 'Optimus team member (CAEX)?',
    shopType: 'Business type',
    checking: 'Checking...',
    loginSubtitle: 'Welcome back, please log in to your account.',
    registerSubtitle: 'Launch your store with a 14-day free trial.',
    noAccount: 'Don’t have an account?',
    hasAccount: 'Already have an account?',
  },
  workspace: {
    dashboard: 'Dashboard',
    products: 'Merchandise',
    sales: 'Sales',
    purchases: 'Purchases',
    debts: 'Customer debts',
    inventory: 'Inventory',
    assistant: 'Optimus assistant',
    admin: 'Team & license',
    profile: 'Profile',
    home: 'Home',
    logout: 'Log out',
    trialLabel: 'Free trial (14 days)',
    patronRole: 'Owner',
    employeRole: 'Employee',
    switchToDark: 'Switch to dark theme',
    switchToLight: 'Switch to light theme',
    openingWorkspace: 'Opening your workspace…',
  },
};

const SW: TranslationDict = {
  nav: {
    home: 'Nyumbani',
    features: 'Vipengele',
    solutions: 'Suluhisho',
    pricing: 'Bei',
    contact: 'Wasiliana',
    login: 'Ingia',
    register: 'Jisajili',
    mySpace: 'Eneo langu',
    open: 'Fungua',
    backHome: 'Rudi nyumbani',
  },
  hero: {
    line1: 'Simamia. Uza.',
    accent: 'Endeleza.',
    subtitle:
      'Optimus ni programu kamili ya usimamizi wa stoki, madeni ya wateja na ufuatiliaji wa moja kwa moja iliyotengenezwa na CAEX kwa biashara ndogo.',
    cta: 'Gundua Optimus',
  },
  features: {
    kicker: 'Vipengele vyetu',
    titleBefore: 'Kila unachohitaji ili ',
    titleAccent: 'kufanikiwa',
    intro:
      'Zana zilizo wazi na zilizounganishwa kufuatilia bidhaa zako, mauzo na madeni bila makosa ya hesabu.',
    botKicker: 'Optimus · Msaidizi aliyejumuishwa',
    botTitle: 'Optimus anajibu kwa takwimu zako halisi',
    botBody:
      'Uliza maswali kuhusu mauzo ya leo, bidhaa zinazokaribia kuisha au madeni yaliyochelewa: kila jibu linasomwa moja kwa moja kutoka kwenye data ya duka lako.',
    items: [
      {
        num: '01',
        title: 'Ufuatiliaji wa stoki kwa wakati halisi',
        desc: 'Kila bidhaa inayoingia na kila mauzo, hasara au uharibifu inasasisha stoki moja kwa moja ili ujue wakati wote kile ulichonacho.',
      },
      {
        num: '02',
        title: 'Arifa za kuagiza upya',
        desc: 'Kiwango kilichowekwa kwa kila bidhaa kinakuarifu wakati wa kununua tena ili kuepuka kuishiwa au kununua kupita kiasi.',
      },
      {
        num: '03',
        title: 'Ufuatiliaji wa historia',
        desc: 'Kila harakati inahifadhi tarehe, mtumiaji, idadi na sababu, kusaidia kugundua upotevu au wizi na kutoa ushahidi.',
      },
      {
        num: '04',
        title: 'Hesabu ya stoki na udhibiti wa tofauti',
        desc: 'Linganisha kwa urahisi stoki iliyohesabiwa na iliyorekodiwa ili kutambua tofauti na kuzirekebisha kwa sababu iliyo wazi.',
      },
      {
        num: '05',
        title: 'Ripoti na thamani ya biashara',
        desc: 'Angalia thamani ya stoki, bidhaa zinazouzwa zaidi, zinazolala, faida yako na muhtasari wa siku ili kufanya maamuzi sahihi.',
      },
    ],
  },
  solutions: {
    kicker: 'Maduka · Famasia · Chakula na mengine mengi',
    titleBefore: 'Endesha biashara yako na ',
    desc: 'Imetengenezwa kwa maduka, famasia na biashara mbalimbali: stoki inayohesabiwa upya, malipo yaliyothibitishwa na faida inayoonekana na mmiliki pekee.',
    cta: 'Gundua suluhisho',
    timeTitle: 'Okoa muda',
    timeDesc: 'Rekodi mauzo na bidhaa mpya kwa sekunde chache tu.',
    multiTitle: 'Biashara nyingi',
    multiDesc: 'Seva moja yenye utenganishaji mkali kwa kila biashara.',
  },
  roles: {
    kicker: 'Maeneo yaliyotengwa',
    titleBefore: 'Imeundwa kwa kila ',
    titleAccent: 'jukumu',
    patronTitle: 'Mmiliki',
    patronIntro: 'Mmiliki anaweza:',
    patronBullets: [
      'Kuunda, kuhariri na kuzima bidhaa, kategoria, bei za kununua/kuuza na viwango vya arifa.',
      'Kuongeza bidhaa mpya (kwa mmiliki pekee).',
      'Kuona faida, bei za ununuzi na makadirio ya mapato.',
      'Kufuta mauzo, kutoa punguzo, kurekebisha au kufuta deni.',
      'Kuthibitisha au kukataa tofauti za hesabu ya stoki.',
      'Kuunda na kuzima akaunti za wafanyakazi.',
      'Kuhamisha data, kuona usajili, na kutumia msaidizi Optimus ikiwa ProMax imewashwa.',
      'Kufanya pia yote anayofanya mfanyakazi.',
    ],
    patronLogin: 'Ingia kama Mmiliki',
    patronOpen: 'Fungua eneo la Mmiliki',
    employeTitle: 'Mfanyakazi',
    employeIntro: 'Mfanyakazi anaweza pekee:',
    employeBullets: [
      'Kurekodi mauzo kwa bei zilizowekwa na mmiliki bila punguzo, na kushiriki risiti.',
      'Kurekodi deni (mdeni, kiasi, baki, tarehe ya mwisho) na malipo.',
      'Kuhesabu stoki wakati wa ukaguzi na kuituma kwa mmiliki.',
      'Kuona bidhaa na idadi na bei za kuuza bila bei za ununuzi wala faida.',
      'Kuona muhtasari wa siku bila faida wala mapato.',
    ],
    employeLogin: 'Ingia kama Mfanyakazi',
    employeOpen: 'Nenda kaunta ya mauzo',
  },
  pricing: {
    title: 'Bei rahisi na za uwazi',
    subtitle:
      'Badilisha muda ili kuona bei zinazohusika ($). Jaribio la bure la siku 14 lenye vipengele vyote vya Pro na idadi ndogo ya maswali kwa Optimus.',
    durations: {
      '1m': 'Mwezi 1',
      '3m': 'Miezi 3',
      '6m': 'Miezi 6',
      '12m': 'Miezi 12',
    },
    noCommit: 'Bila mkataba wa lazima',
    popular: 'Maarufu',
    per14Days: '/ siku 14',
    trialTitle: 'Jaribio la bure',
    trialCta: 'Anza sasa',
    trialBullets: [
      'Vipengele vyote vya Pro vimejumuishwa',
      'Idadi ndogo kwa msaidizi Optimus',
      'Mauzo ya taslimu na ya mkopo',
      'Usimamizi wa madeni ya wateja',
      'Hesabu ya stoki na uhamishaji CSV',
    ],
    proTitle: 'Pro',
    proCta: 'Chagua Pro',
    proBullets: [
      'Stoki ya daftari na misimbo PRD',
      'Mauzo ya taslimu na ya mkopo',
      'Madeni na marejesho ya wateja',
      'Akaunti za Mmiliki na Wafanyakazi',
      'Hesabu na udhibiti wa tofauti',
      'Ukaguzi kamili na CSV',
    ],
    proMaxTitle: 'ProMax',
    proMaxCta: 'Chagua ProMax',
    proMaxBullets: [
      'Vipengele vyote vya Pro',
      'Msaidizi Optimus ndani ya mfumo',
      'Kusoma takwimu halisi moja kwa moja',
      'Arifa za stoki na upungufu',
      'Ufuatiliaji wa mauzo na madeni',
      'Kupanda ngazi kwa prorata (2,50 $/mwezi)',
    ],
    sub1m: 'Bila mkataba wa lazima',
    sub3mPro: 'Takriban ~4,50 $ / mwezi',
    sub6mPro: 'Takriban ~4,08 $ / mwezi',
    sub12mPro: 'Takriban ~3,50 $ / mwezi · okoa 24 $',
    sub3mProMax: 'Takriban ~7,83 $ / mwezi',
    sub6mProMax: 'Takriban ~6,92 $ / mwezi',
    sub12mProMax: 'Takriban ~6 $ / mwezi · okoa 36 $',
    prorataLead: 'Kupanda ngazi (Pro mwaka → ProMax):',
    prorataBody: 'malipo kwa uwiano wa',
    prorataAmount: '2,50 $ kwa kila mwezi uliobaki',
    prorataTail: 'hadi mwisho wa mkataba.',
  },
  newsletter: {
    title: 'Endelea kupata habari za maendeleo ya Optimus',
    subtitle:
      'Pokea masasisho ya mradi wa CAEX, upatikanaji wa malipo ya Mobile Money na ufunguzi wa akaunti mpya.',
    placeholder: 'Barua pepe yako',
    cta: 'Jisajili',
    consent: 'Ninakubali kupokea taarifa kutoka mradi wa Optimus (CAEX).',
    errEmail: 'Tafadhali weka anwani sahihi ya barua pepe.',
    errConsent: 'Thibitisha kisanduku cha idhini ili kupokea habari za Optimus.',
    okPrefix: 'Asante, anwani ',
    okSuffix: ' imesajiliwa kufuatilia uzinduzi wa Optimus.',
  },
  footer: {
    productOf: 'Bidhaa ya CAEX',
    desc: 'Suluhisho la usimamizi wa stoki, mauzo na ufuatiliaji wa wakati halisi kwa biashara za ukubwa wote. Ya kuaminika, rahisi na salama.',
    colProduct: 'Bidhaa',
    linkFeatures: 'Vipengele',
    linkPricing: 'Bei Pro & ProMax',
    linkAssistant: 'Msaidizi Optimus',
    colInfo: 'Taarifa',
    chooseLanguage: 'Chagua lugha',
    terms: 'Masharti ya jumla',
    privacy: 'Sera ya faragha',
    help: 'Msaada na usaidizi',
    copyright: '© 2026 Optimus — Bidhaa ya CAEX. Haki zote zimehifadhiwa.',
  },
  info: {
    termsTitle: 'Masharti ya jumla',
    termsSub: 'Mwongozo wa matumizi ya programu ya Optimus, bidhaa ya CAEX.',
    termsUpdated: 'Sasisho la mwisho: Desemba 2026',
    privacyTitle: 'Sera ya faragha',
    privacySub: 'Ulinzi, usiri na usalama wa data za biashara yako.',
    privacyUpdated: 'Sasisho la mwisho: Desemba 2026',
    helpTitle: 'Msaada na usaidizi',
    helpSub: 'Majibu ya wazi na msaada kwa timu yako.',
    helpUpdated: 'Msaada Optimus · Bidhaa ya CAEX',
    faqHeading: 'Maswali yanayoulizwa mara kwa mara',
    supportHeading: 'Wasiliana na msaada wa Optimus',
    fullName: 'Jina kamili',
    fullNamePh: 'Jina lako',
    shopName: 'Jina la duka (hiari)',
    shopNamePh: 'Mf. Duka la Kivu',
    email: 'Barua pepe',
    subject: 'Mada',
    message: 'Ujumbe wako',
    messagePh: 'Eleza swali au tatizo ulilokutana nalo...',
    send: 'Tuma ombi',
    subjectOptions: [
      'Uwezeshaji Pro / ProMax',
      'Ufikiaji au nenosiri',
      'Stoki, mauzo au bidhaa',
      'Ombi jingine',
    ],
  },
  auth: {
    loginTab: 'Ingia',
    registerTab: 'Fungua akaunti',
    loginTitle: 'Kuingia',
    registerTitle: 'Usajili',
    teamLoginTitle: 'Dashibodi ya Timu CAEX',
    teamSetupTitle: 'Usanidi wa Msimamizi',
    email: 'Barua pepe',
    password: 'Nenosiri',
    fullName: 'Jina kamili',
    shopName: 'Jina la biashara',
    phone: 'Simu',
    signIn: 'Ingia',
    createAccount: 'Fungua akaunti yangu',
    teamPrompt: 'Mwanachama wa timu ya Optimus (CAEX)?',
    shopType: 'Aina ya biashara',
    checking: 'Inathibitisha...',
    loginSubtitle: 'Karibu tena, ingia kwenye akaunti yako.',
    registerSubtitle: 'Anzisha duka lako na jaribio la bure la siku 14.',
    noAccount: 'Huna akaunti?',
    hasAccount: 'Tayari una akaunti?',
  },
  workspace: {
    dashboard: 'Dashibodi',
    products: 'Bidhaa',
    sales: 'Mauzo',
    purchases: 'Manunuzi',
    debts: 'Madeni ya wateja',
    inventory: 'Ukaguzi wa stoki',
    assistant: 'Msaidizi Optimus',
    admin: 'Timu na leseni',
    profile: 'Wasifu',
    home: 'Nyumbani',
    logout: 'Toka',
    trialLabel: 'Jaribio la bure (siku 14)',
    patronRole: 'Mmiliki',
    employeRole: 'Mfanyakazi',
    switchToDark: 'Badilisha hadi mandhari meusi',
    switchToLight: 'Badilisha hadi mandhari meupe',
    openingWorkspace: 'Inafungua eneo lako…',
  },
};

const LN: TranslationDict = {
  nav: {
    home: 'Ebandeli',
    features: 'Makoki',
    solutions: 'Biyano',
    pricing: 'Ntalo',
    contact: 'Komela biso',
    login: 'Kota',
    register: 'Komisa nkombo',
    mySpace: 'Esika na ngai',
    open: 'Fungola',
    backHome: 'Zonga na ebandeli',
  },
  hero: {
    line1: 'Gérer. Teka.',
    accent: 'Kolisa.',
    subtitle:
      'Optimus ezali logiciel ya kokamba stock, banyongo ya ba clients mpe kolandela mombongo na ntango ya solo, esalami na CAEX mpo na mimbongo mike.',
    cta: 'Tala Optimus',
  },
  features: {
    kicker: 'Makoki na biso',
    titleBefore: 'Nyonso oyo esengeli mpo na ',
    titleAccent: 'kolonga',
    intro:
      'Bisaleli ya polele oyo ekangami mpo na kolanda biloko, boteki mpe banyongo na yo kozanga libunga ya motango.',
    botKicker: 'Optimus · Mosalisi akotisami',
    botTitle: 'Optimus ayanolaka na mitango na yo ya solo',
    botBody:
      'Tuna mituna na ntina ya boteki ya lelo, biloko oyo elingi kosila to banyongo oyo esili ntango : eyano nyonso etangami mbala moko na base ya magazini na yo.',
    items: [
      {
        num: '01',
        title: 'Kolanda stock na ntango ya solo',
        desc: 'Eloko nyonso oyo ekoti mpe nyonso oyo ebimi (boteki, kobebisa, kobungisa) ebongisaka stock mbala moko mpo oyeba ntango nyonso oyo ozali na yango.',
      },
      {
        num: '02',
        title: 'Alarme ya kosomba lisusu',
        desc: 'Limite oyo etyami mpo na eloko moko na moko ekebisaka yo ntango ya kosomba lisusu mpo na kopekisa kozanga biloko to kosomba mingi koleka.',
      },
      {
        num: '03',
        title: 'Elembo ya mosala nyonso',
        desc: 'Kosala nyonso ebombaka dati, mosaleli, motango mpe ntina mpo na komona bobungisi to moyibi mpe kozala na elembeteli.',
      },
      {
        num: '04',
        title: 'Inventaire mpe kotala bokeseni',
        desc: 'Kokanisa na pete stock oyo etangami na oyo ekomami mpo na komona bokeseni mpe kobongisa yango na ntina ya polele.',
      },
      {
        num: '05',
        title: 'Ba rapports mpe motuya',
        desc: 'Tala motuya ya stock, biloko oyo etekamaka mingi, oyo ezali kolala, benefisi na yo mpe bosukisi ya mokolo mpo na kozwa bikateli ya malamu.',
      },
    ],
  },
  solutions: {
    kicker: 'Ba boutiques · Ba pharmacies · Ba alimentations mpe misusu',
    titleBefore: 'Kamba mombongo na yo na ',
    desc: 'Esalami mpo na ba boutiques, ba pharmacies mpe mimbongo misusu : stock etangamaka na journal, bafuteli ya banyongo etalelamaka mpe benefisi emonanaka kaka na patron.',
    cta: 'Tala biyano',
    timeTitle: 'Kobomba ntango',
    timeDesc: 'Koma boteki mpe bokoti ya biloko na mwa basekonde.',
    multiTitle: 'Mimbongo mingi',
    multiDesc: 'Serveur moko oyo ekaboli mombongo moko na moko malamu.',
  },
  roles: {
    kicker: 'Bisika bikabwami',
    titleBefore: 'Esalami mpo na mokumba ',
    titleAccent: 'moko na moko',
    patronTitle: 'Patron',
    patronIntro: 'Patron akoki :',
    patronBullets: [
      'Kosala, kobongola mpe kokanga biloko, ba catégories, ntalo ya kosomba/koteka mpe ba alertes.',
      'Kobakisa biloko (kaka mpo na patron).',
      'Komona benefisi, ntalo ya kosomba mpe litomba.',
      'Koboya boteki, kopesa remise, kobongisa to kolongola nyongo.',
      'Kondima to koboya bokeseni ya inventaire.',
      'Kosala mpe kokanga ba comptes ya ba employés.',
      'Kobimisa ba données, kotala abonnement, kosalela Optimus soki ProMax efungwami.',
      'Kosala mpe nyonso oyo employé asalaka.',
    ],
    patronLogin: 'Kokota Patron',
    patronOpen: 'Fungola esika ya Patron',
    employeTitle: 'Employé',
    employeIntro: 'Employé akoki kaka :',
    employeBullets: [
      'Kokoma boteki na ntalo oyo patron atye, kozanga remise, mpe kopesa reçu.',
      'Kokoma nyongo (client, motango, oyo etikali, dati) mpe kofuta.',
      'Kotanga stock na ntango ya inventaire mpe kotinda epai ya patron.',
      'Kotala biloko na motango mpe ntalo ya koteka kozanga ntalo ya kosomba to benefisi.',
      'Kotala bosukisi ya mokolo kozanga benefisi.',
    ],
    employeLogin: 'Kokota Employé',
    employeOpen: 'Kende na comptoir',
  },
  pricing: {
    title: 'Ntalo ya pete mpe ya polele',
    subtitle:
      'Bongola ntango mpo na komona ntalo ($) ya formule moko na moko. Komeka ya ofele mikolo 14 na makoki nyonso ya Pro mpe mwa mituna epai ya Optimus.',
    durations: {
      '1m': 'Sanza 1',
      '3m': 'Sanza 3',
      '6m': 'Sanza 6',
      '12m': 'Sanza 12',
    },
    noCommit: 'Kozanga mokanda ya kotungisa',
    popular: 'Elingami mingi',
    per14Days: '/ mikolo 14',
    trialTitle: 'Komeka ya ofele',
    trialCta: 'Banda',
    trialBullets: [
      'Makoki nyonso ya Pro ekotisami',
      'Mwa mituna epai ya mosalisi Optimus',
      'Boteki ya mbongo mpe na nyongo',
      'Kokamba banyongo ya ba clients',
      'Inventaire mpe exports CSV',
    ],
    proTitle: 'Pro',
    proCta: 'Pona Pro',
    proBullets: [
      'Stock na journal mpe ba codes PRD',
      'Boteki ya mbongo mpe na nyongo',
      'Banyongo mpe kofuta ya ba clients',
      'Ba comptes Patron mpe Employé',
      'Inventaire mpe kotala bokeseni',
      'Audit mobimba mpe exports CSV',
    ],
    proMaxTitle: 'ProMax',
    proMaxCta: 'Pona ProMax',
    proMaxBullets: [
      'Makoki nyonso ya Pro',
      'Mosalisi Optimus akotisami',
      'Kotanga mitango ya solo mbala moko',
      'Ba alertes ya stock mpe kozanga',
      'Kolanda boteki mpe banyongo',
      'Komata na prorata (2,50 $/sanza)',
    ],
    sub1m: 'Kozanga mokanda ya kotungisa',
    sub3mPro: 'Pene na ~4,50 $ / sanza',
    sub6mPro: 'Pene na ~4,08 $ / sanza',
    sub12mPro: 'Pene na ~3,50 $ / sanza · obombi 24 $',
    sub3mProMax: 'Pene na ~7,83 $ / sanza',
    sub6mProMax: 'Pene na ~6,92 $ / sanza',
    sub12mProMax: 'Pene na ~6 $ / sanza · obombi 36 $',
    prorataLead: 'Komata (Pro ya mbula → ProMax) :',
    prorataBody: 'lifuti ya prorata ya',
    prorataAmount: '2,50 $ mpo na sanza moko na moko oyo etikali',
    prorataTail: 'kino suka ya ntango.',
  },
  newsletter: {
    title: 'Zala na sango ya bopusi ya Optimus',
    subtitle:
      'Zwa ba mises à jour ya projet CAEX, bobimi ya kofuta na Mobile Money mpe bofungoli ya ba comptes ya sika.',
    placeholder: 'Adresse e-mail na yo',
    cta: 'Komisa nkombo',
    consent: 'Nandimi kozwa ba sango ya projet Optimus (CAEX).',
    errEmail: 'Limbisa, koma adresse e-mail ya malamu.',
    errConsent: 'Ndima case mpo na kozwa ba sango ya Optimus.',
    okPrefix: 'Matondo, adresse ',
    okSuffix: ' ekomami mpo na kolanda bobimi ya Optimus.',
  },
  footer: {
    productOf: 'Eloko ya CAEX',
    desc: 'Lolenge ya kokamba stock, boteki mpe kolanda na ntango ya solo mpo na mimbongo nyonso. Ya solo, ya pete mpe ya bokengi.',
    colProduct: 'Eloko',
    linkFeatures: 'Makoki',
    linkPricing: 'Ntalo Pro & ProMax',
    linkAssistant: 'Mosalisi Optimus',
    colInfo: 'Basango',
    chooseLanguage: 'Pona lokótá',
    terms: 'Mibeko ya bosaleli',
    privacy: 'Mobeko ya kobomba sekele',
    help: 'Lisalisi mpe lisungi',
    copyright: '© 2026 Optimus — Eloko ya CAEX. Makoki nyonso mabombami.',
  },
  info: {
    termsTitle: 'Mibeko ya bosaleli',
    termsSub: 'Mibeko ya kosalela logiciel Optimus, eloko ya CAEX.',
    termsUpdated: 'Mbongwana ya suka : sanza ya 12, 2026',
    privacyTitle: 'Mobeko ya kobomba sekele',
    privacySub: 'Bobateli mpe bokengi ya basango ya mombongo na yo.',
    privacyUpdated: 'Mbongwana ya suka : sanza ya 12, 2026',
    helpTitle: 'Lisalisi mpe lisungi',
    helpSub: 'Biyano ya polele mpe lisungi mpo na équipe na yo.',
    helpUpdated: 'Lisungi Optimus · Eloko ya CAEX',
    faqHeading: 'Mituna oyo etunamaka mingi',
    supportHeading: 'Komela lisungi ya Optimus',
    fullName: 'Nkombo mobimba',
    fullNamePh: 'Nkombo na yo',
    shopName: 'Nkombo ya mombongo (soki olingi)',
    shopNamePh: 'Ndakisa : Boutique Kivu',
    email: 'Adresse e-mail',
    subject: 'Likambo',
    message: 'Nsango na yo',
    messagePh: 'Limbola motuna to mokakatano na yo...',
    send: 'Tinda sango',
    subjectOptions: [
      'Kofungola Pro / ProMax',
      'Kokota to mot de passe',
      'Stock, boteki to biloko',
      'Motuna mosusu',
    ],
  },
  auth: {
    loginTab: 'Kota',
    registerTab: 'Sala compte',
    loginTitle: 'Kokota',
    registerTitle: 'Komikomisa',
    teamLoginTitle: 'Esika ya Équipe CAEX',
    teamSetupTitle: 'Kobongisa Admin',
    email: 'Adresse e-mail',
    password: 'Mot de passe',
    fullName: 'Nkombo mobimba',
    shopName: 'Nkombo ya mombongo',
    phone: 'Telefone',
    signIn: 'Kota',
    createAccount: 'Sala compte na ngai',
    teamPrompt: 'Mosaleli ya équipe Optimus (CAEX) ?',
    shopType: 'Lolenge ya mombongo',
    checking: 'Totali...',
    loginSubtitle: 'Boyei malamu lisusu, kota na compte na yo.',
    registerSubtitle: 'Bandisa mombongo na yo na mikolo 14 ya komeka ya ofele.',
    noAccount: 'Ozali na compte te?',
    hasAccount: 'Osili kozala na compte?',
  },
  workspace: {
    dashboard: 'Tableau ya bosangisi',
    products: 'Biloko',
    sales: 'Boteki',
    purchases: 'Bosombi',
    debts: 'Banyongo ya clients',
    inventory: 'Inventaire',
    assistant: 'Mosalisi Optimus',
    admin: 'Équipe & licence',
    profile: 'Profil',
    home: 'Ebandeli',
    logout: 'Kobima',
    trialLabel: 'Komeka ya ofele (mikolo 14)',
    patronRole: 'Patron',
    employeRole: 'Employé',
    switchToDark: 'Kota na mwinda ya molili',
    switchToLight: 'Kota na mwinda ya polele',
    openingWorkspace: 'Bofungoli esika na yo…',
  },
};

const LUA: TranslationDict = {
  nav: {
    home: 'Mbanga',
    features: 'Midimu',
    solutions: 'Mandamuna',
    pricing: 'Mushinga',
    contact: 'Tutumina',
    login: 'Buela',
    register: 'Funda dina',
    mySpace: 'Muaba wanyi',
    open: 'Bulula',
    backHome: 'Pingana ku mbanga',
  },
  hero: {
    line1: 'Lama. Panisha.',
    accent: 'Kolesha.',
    subtitle:
      'Optimus ngi logiciel wa kulama bintu mu depo, mabanza a basumbi ne kulonda malu dîba dionso, muenza kudi CAEX bua midimu mikese.',
    cta: 'Manya Optimus',
  },
  features: {
    kicker: 'Midimu yetu',
    titleBefore: 'Bionso bidi bikengedibua bua ',
    titleAccent: 'kupita',
    intro:
      'Biamu bilele ne bisuikakaja bua kulonda bintu, dipanisha ne mabanza kayi ne tshilema.',
    botKicker: 'Optimus · Mukuatshishi muela munda',
    botTitle: 'Optimus udi wandamuna ne mibalu yebe milelela',
    botBody:
      'Ebeja nkonko bua dipanisha dia lelu, bintu bidi bijika anyi mabanza mapiakane : diandamuna dionso didi dibadibua mu base ya butiki buebe.',
    items: [
      {
        num: '01',
        title: 'Kulonda stock dîba dionso',
        desc: 'Tshintu tshionso tshibuela ne tshipatuka (dipanisha, dijimija, ditshibuka) tshidi tshiakajilula stock diakamue bua kumanya bidi bishala.',
      },
      {
        num: '02',
        title: 'Dimanyisha dia kusumba kabidi',
        desc: 'Mushindu muela ku tshintu tshionso udi ukumanyisha dîba dia kusumba kabidi bua kupangila kashidi anyi kusumba bipite bungi.',
      },
      {
        num: '03',
        title: 'Dilonda dia malu onso',
        desc: 'Mudimu wonso udi ulama dituku, muenji, bungi ne bualu bua kumona majimija anyi buibi ne kuikala ne tshijadiki.',
      },
      {
        num: '04',
        title: 'Inventaire ne dikontolola mishilangana',
        desc: 'Fuanyikija bipepe stock mubadibua ne mufundibua bua kumona mishilangana ne kuyiakaja bimpe.',
      },
      {
        num: '05',
        title: 'Marapports ne mushinga wa bintu',
        desc: 'Tangila mushinga wa stock, bintu bidi bipanibua bikole, bidi bijala ne difutu diebe bua kuangata mapangadika mimpe.',
      },
    ],
  },
  solutions: {
    kicker: 'Mabutiki · Mafarmasi · Biakudia ne bikuabo',
    titleBefore: 'Lombola mudimu webe ne ',
    desc: 'Muenza bua mabutiki, mafarmasi ne midimu mikuabo : stock udi ubadibua kabidi, mabanza mafutshibua ne difutu dimonibua anu kudi mfumu.',
    cta: 'Manya mandamuna',
    timeTitle: 'Kulama dîba',
    timeDesc: 'Funda dipanisha ne dibuela dia bintu mu nsengonde mikese.',
    multiTitle: 'Midimu mingi',
    multiDesc: 'Serveur umue udi ubulula mudimu wonso ku bule.',
  },
  roles: {
    kicker: 'Miaba mitapuluke',
    titleBefore: 'Muenza bua mudimu ',
    titleAccent: 'wonso',
    patronTitle: 'Mfumu (Patron)',
    patronIntro: 'Mfumu udi mua :',
    patronBullets: [
      'Kuenza, kushintulula ne kukanga bintu, nkosolu, mishinga ya kusumba/kupanisha ne dimanyisha.',
      'Kukumbaja bintu mu depo (anu bua mfumu).',
      'Kumona difutu, mishinga ya kusumba ne tshia kupeta.',
      'Kulekela dipanisha, kufila remise, kuakaja anyi kukupula dibanza.',
      'Kuitaba anyi kubenga mishilangana ya inventaire.',
      'Kuenza ne kukanga ma compte a bena mudimu.',
      'Kupatula malu, kutangila mushinga, kuenza mudimu ne Optimus biikala ProMax mutama.',
      'Kuenza kabidi bionso bidi muena mudimu wenza.',
    ],
    patronLogin: 'Dibuela Mfumu',
    patronOpen: 'Bulula muaba wa Mfumu',
    employeTitle: 'Muena mudimu',
    employeIntro: 'Muena mudimu udi mua anu :',
    employeBullets: [
      'Kufunda dipanisha ku mishinga ya mfumu kayi ne remise, ne kuaba reçu.',
      'Kufunda dibanza (musumbi, bungi, bishala, dituku) ne difuta.',
      'Kubala stock pa inventaire ne kutuma kudi mfumu.',
      'Kutangila bintu ne bungi ne mushinga wa kupanisha kayi ne mushinga wa kusumba.',
      'Kutangila dikosa dia dituku kayi ne difutu.',
    ],
    employeLogin: 'Dibuela Muena mudimu',
    employeOpen: 'Ya ku muaba wa dipanisha',
  },
  pricing: {
    title: 'Mishinga mipepe ne milele',
    subtitle:
      'Shintulula dîba bua kumona mishinga ($). Kuteta kwa tshianana kua matuku 14 ne midimu yonso ya Pro ne nkonko mikese kudi Optimus.',
    durations: {
      '1m': 'Ngondo 1',
      '3m': 'Ngondo 3',
      '6m': 'Ngondo 6',
      '12m': 'Ngondo 12',
    },
    noCommit: 'Kayi ne mukanda wa dipangila',
    popular: 'Mubika bikole',
    per14Days: '/ matuku 14',
    trialTitle: 'Kuteta kwa tshianana',
    trialCta: 'Tuadija',
    trialBullets: [
      'Midimu yonso ya Pro yonso muela',
      'Nkonko mikese kudi Optimus',
      'Dipanisha dia mfalanga ne dibanza',
      'Kulama mabanza a basumbi',
      'Inventaire ne exports CSV',
    ],
    proTitle: 'Pro',
    proCta: 'Sangula Pro',
    proBullets: [
      'Stock mu mukanda ne code PRD',
      'Dipanisha dia mfalanga ne dibanza',
      'Mabanza ne mafuta a basumbi',
      'Ma compte Mfumu ne Bena mudimu',
      'Inventaire ne dikontolola',
      'Audit mujima ne CSV',
    ],
    proMaxTitle: 'ProMax',
    proMaxCta: 'Sangula ProMax',
    proMaxBullets: [
      'Midimu yonso ya Pro',
      'Mukuatshishi Optimus munda',
      'Kubala mibalu milelela',
      'Dimanyisha dia stock',
      'Kulonda dipanisha ne mabanza',
      'Kubanda ku prorata (2,50 $/ngondo)',
    ],
    sub1m: 'Kayi ne mukanda wa dipangila',
    sub3mPro: 'Mudi ~4,50 $ / ngondo',
    sub6mPro: 'Mudi ~4,08 $ / ngondo',
    sub12mPro: 'Mudi ~3,50 $ / ngondo · ulama 24 $',
    sub3mProMax: 'Mudi ~7,83 $ / ngondo',
    sub6mProMax: 'Mudi ~6,92 $ / ngondo',
    sub12mProMax: 'Mudi ~6 $ / ngondo · ulama 36 $',
    prorataLead: 'Kubanda (Pro ya tshidimu → ProMax) :',
    prorataBody: 'difuta dia prorata dia',
    prorataAmount: '2,50 $ bua ngondo wonso mushale',
    prorataTail: 'too ne ndekelu.',
  },
  newsletter: {
    title: 'Ikala ne mukenji wa dibanda dia Optimus',
    subtitle:
      'Angata malu mapiamapia a CAEX, difuta dia Mobile Money ne dibulula dia ma compte mapiamapia.',
    placeholder: 'E-mail yebe',
    cta: 'Funda dina',
    consent: 'Ndi ngitaba kuangata mikanda ya mudimu Optimus (CAEX).',
    errEmail: 'Funda adresse e-mail milelela.',
    errConsent: 'Jadika tshilama bua kuangata malu a Optimus.',
    okPrefix: 'Tuasakidila, adresse ',
    okSuffix: ' mufundibua bua kulonda dibuka dia Optimus.',
  },
  footer: {
    productOf: 'Tshintu tshia CAEX',
    desc: 'Njila wa kulama stock, dipanisha ne kulonda dîba dionso bua midimu yonso. Milelela, mipepe ne mikuba.',
    colProduct: 'Tshintu',
    linkFeatures: 'Midimu',
    linkPricing: 'Mishinga Pro & ProMax',
    linkAssistant: 'Mukuatshishi Optimus',
    colInfo: 'Malu',
    chooseLanguage: 'Sunguila muakulu',
    terms: 'Mikenji ya dienza mudimu',
    privacy: 'Mikenji ya kulama masokoka',
    help: 'Dikuatshisha ne diambuluisha',
    copyright: '© 2026 Optimus — Tshintu tshia CAEX. Manemu onso makuba.',
  },
  info: {
    termsTitle: 'Mikenji ya dienza mudimu',
    termsSub: 'Mikenji ya dienza mudimu ne Optimus, tshintu tshia CAEX.',
    termsUpdated: 'Diakajilula dia ndekelu : ngondo 12, 2026',
    privacyTitle: 'Mikenji ya kulama masokoka',
    privacySub: 'Dikuba ne busunguluji bua malu a mudimu webe.',
    privacyUpdated: 'Diakajilula dia ndekelu : ngondo 12, 2026',
    helpTitle: 'Dikuatshisha ne diambuluisha',
    helpSub: 'Mandamuna malele ne diambuluisha bua équipe yebe.',
    helpUpdated: 'Diambuluisha Optimus · Tshintu tshia CAEX',
    faqHeading: 'Nkonko idibo bebeja bikole',
    supportHeading: 'Tumina diambuluisha dia Optimus',
    fullName: 'Dina dionso',
    fullNamePh: 'Dina diebe',
    shopName: 'Dina dia butiki (bua kusungula)',
    shopNamePh: 'Ex. Butiki Kivu',
    email: 'E-mail',
    subject: 'Bualu',
    message: 'Mukenji webe',
    messagePh: 'Londa lukonko anyi tshilumbu tshiebe...',
    send: 'Tuma mukenji',
    subjectOptions: [
      'Ditamisha Pro / ProMax',
      'Dibuela anyi mot de passe',
      'Stock, dipanisha anyi bintu',
      'Lukuabo lukonko',
    ],
  },
  auth: {
    loginTab: 'Buela',
    registerTab: 'Enza compte',
    loginTitle: 'Dibuela',
    registerTitle: 'Difunda dina',
    teamLoginTitle: 'Console Équipe CAEX',
    teamSetupTitle: 'Dilongolola Admin',
    email: 'E-mail',
    password: 'Mot de passe',
    fullName: 'Dina dionso',
    shopName: 'Dina dia mudimu',
    phone: 'Telefone',
    signIn: 'Buela',
    createAccount: 'Enza compte wanyi',
    teamPrompt: 'Muena équipe Optimus (CAEX)?',
    shopType: 'Mushindu wa mudimu',
    checking: 'Ditangila...',
    loginSubtitle: 'Moyo kuikala, buela mu compte webe.',
    registerSubtitle: 'Bangisha mudimu webe ne matuku 14 a kuteta kua tshianana.',
    noAccount: 'Kuenena ne compte?',
    hasAccount: 'Ukadi ne compte?',
  },
  workspace: {
    dashboard: 'Tableau ya kulonda',
    products: 'Bintu',
    sales: 'Dipanisha',
    purchases: 'Disumba',
    debts: 'Mabanza a basumbi',
    inventory: 'Inventaire',
    assistant: 'Mukuatshishi Optimus',
    admin: 'Équipe & licence',
    profile: 'Profil',
    home: 'Mbanga',
    logout: 'Patuka',
    trialLabel: 'Kuteta kwa tshianana (matuku 14)',
    patronRole: 'Mfumu',
    employeRole: 'Muena mudimu',
    switchToDark: 'Shintulula ku tshifuidi',
    switchToLight: 'Shintulula ku butoke',
    openingWorkspace: 'Dibulula muaba webe…',
  },
};

const KG: TranslationDict = {
  nav: {
    home: 'Luyantiku',
    features: 'Bisalu',
    solutions: 'Bimvutu',
    pricing: 'Ntalu',
    contact: 'Sonika',
    login: 'Kota',
    register: 'Sonika zina',
    mySpace: 'Kisika kiame',
    open: 'Zibula',
    backHome: 'Vutuka ku luyantiku',
  },
  hero: {
    line1: 'Lunda. Teka.',
    accent: 'Yedisa.',
    subtitle:
      'Optimus ke logiciel ya kulunda bima, bamfuka ya basumbi ye kulanda ntangu yonso, yasalwa kwa CAEX sambu na bamumbongo ya fioti.',
    cta: 'Zaba Optimus',
  },
  features: {
    kicker: 'Bisalu bieto',
    titleBefore: 'Bionso binena sambu na ',
    titleAccent: 'nunga',
    intro:
      'Bisadilu ya pwelele ye ya kukangama sambu na kulanda bima, buteki ye bamfuka kukonda kifu.',
    botKicker: 'Optimus · Nsadisi wa mukati',
    botTitle: 'Optimus ke vananga mvutu na ntalu zaku za kieleka',
    botBody:
      'Yula biuvu sambu na buteki ya bubu, bima ke zola kusuka to bamfuka ya kusukinina : mvutu yonso ke tangama na base ya magazini naku.',
    items: [
      {
        num: '01',
        title: 'Kulanda stock na ntangu yonso',
        desc: 'Kima yonso ke kota ye ke basika (buteki, kuvidisa, kubuka) ke yidikaka stock na mbala mosi sambu na kuzaba bima bikala.',
      },
      {
        num: '02',
        title: 'Ndonga ya kusumba diaka',
        desc: 'Ndilu ya kutula na kima yonso ke kubanzila ntangu ya kusumba diaka sambu na kubuya kukonda bima to kusumba mingi.',
      },
      {
        num: '03',
        title: 'Kudilanda kwa bisalu',
        desc: 'Kisalalu yonso ke lundaka kilumbu, nsadi, ntalu ye kikuma sambu na kumona luvidi to moyibi ye kuvanda na kivuvu.',
      },
      {
        num: '04',
        title: 'Inventaire ye kufimpaka luswaswanu',
        desc: 'Fwanisa na mpasi ve stock ya kutanga ye ya kusonika sambu na kumona luswaswanu ye kuyidika yau.',
      },
      {
        num: '05',
        title: 'Bamarapports ye ntalu ya bima',
        desc: 'Tala ntalu ya stock, bima ke tekama mingi, bima ya kulala ye ndandu naku sambu na kubaka bangindu ya mbote.',
      },
    ],
  },
  solutions: {
    kicker: 'Babutiki · Bafarmasi · Bima ya kudia ye yankaka',
    titleBefore: 'Tula mumbongo naku na ',
    desc: 'Yasalwa sambu na babutiki, bafarmasi ye bamumbongo yankaka : stock ke tangamaka diaka, mafuta ya bamfuka ke talama ye ndandu ke monika kwa mfumu kaka.',
    cta: 'Zaba bimvutu',
    timeTitle: 'Kulunda ntangu',
    timeDesc: 'Sonika buteki ye bima ya mpa na basekonde fioti.',
    multiTitle: 'Bamumbongo mingi',
    multiDesc: 'Serveur mosi ya ke kabaka mumbongo yonso na bukati.',
  },
  roles: {
    kicker: 'Bisika ya kukabuka',
    titleBefore: 'Yasalwa sambu na kisalu ',
    titleAccent: 'yonso',
    patronTitle: 'Mfumu (Patron)',
    patronIntro: 'Mfumu lenda :',
    patronBullets: [
      'Kusala, kuyidika ye kukanga bima, mitindu, ntalu ya kusumba/kuteka ye bandonga.',
      'Kuyika bima na stock (mfumu kaka).',
      'Kumona ndandu, ntalu ya kusumba ye mbote ya kubaka.',
      'Kukatula buteki, kupesa remise, kuyidika to kukatula mfuka.',
      'Kundima to kubuya luswaswanu ya inventaire.',
      'Kusala ye kukanga ba compte ya basadi.',
      'Kubasisa ba données, kutala ntalu, kusadila Optimus kana ProMax ke sala.',
      'Kusala diaka bionso bisadi ke salaka.',
    ],
    patronLogin: 'Kota Mfumu',
    patronOpen: 'Zibula kisika ya Mfumu',
    employeTitle: 'Nsadi (Employé)',
    employeIntro: 'Nsadi lenda kaka :',
    employeBullets: [
      'Kusonika buteki na ntalu ya mfumu kukonda remise ye kukaba reçu.',
      'Kusonika mfuka (nsumbi, ntalu, bikala, kilumbu) ye kufuta.',
      'Kutanga stock na ntangu ya inventaire ye kutinda kwa mfumu.',
      'Kutala bima ye ntalu ya kuteka kukonda ntalu ya kusumba to ndandu.',
      'Kutala nsongi ya kilumbu kukonda ndandu.',
    ],
    employeLogin: 'Kota Nsadi',
    employeOpen: 'Kwenda na kisika ya buteki',
  },
  pricing: {
    title: 'Ntalu ya pete ye ya pwelele',
    subtitle:
      'Soba ntangu sambu na kumona ntalu ($). Kumeka ya ofele bilumbu 14 na bisalu bionso ya Pro ye biuvu fioti kwa Optimus.',
    durations: {
      '1m': 'Ngonda 1',
      '3m': 'Ngonda 3',
      '6m': 'Ngonda 6',
      '12m': 'Ngonda 12',
    },
    noCommit: 'Kukonda mukanda ya kutungisa',
    popular: 'Zolama mingi',
    per14Days: '/ bilumbu 14',
    trialTitle: 'Kumeka ya ofele',
    trialCta: 'Yantika',
    trialBullets: [
      'Bisalu bionso ya Pro kele',
      'Biuvu fioti kwa nsadisi Optimus',
      'Buteki ya mbongo ye ya mfuka',
      'Kulunda bamfuka ya basumbi',
      'Inventaire ye exports CSV',
    ],
    proTitle: 'Pro',
    proCta: 'Sola Pro',
    proBullets: [
      'Stock na journal ye codes PRD',
      'Buteki ya mbongo ye ya mfuka',
      'Bamfuka ye kufuta ya basumbi',
      'Ba compte Mfumu ye Basadi',
      'Inventaire ye kufimpa',
      'Audit yonso ye CSV',
    ],
    proMaxTitle: 'ProMax',
    proMaxCta: 'Sola ProMax',
    proMaxBullets: [
      'Bisalu bionso ya Pro',
      'Nsadisi Optimus na kati',
      'Kutanga ntalu za kieleka',
      'Bandonga ya stock',
      'Kulanda buteki ye bamfuka',
      'Kumatisa na prorata (2,50 $/ngonda)',
    ],
    sub1m: 'Kukonda mukanda ya kutungisa',
    sub3mPro: 'Kana ~4,50 $ / ngonda',
    sub6mPro: 'Kana ~4,08 $ / ngonda',
    sub12mPro: 'Kana ~3,50 $ / ngonda · lunda 24 $',
    sub3mProMax: 'Kana ~7,83 $ / ngonda',
    sub6mProMax: 'Kana ~6,92 $ / ngonda',
    sub12mProMax: 'Kana ~6 $ / ngonda · lunda 36 $',
    prorataLead: 'Kumatisa (Pro ya mvula → ProMax) :',
    prorataBody: 'mfuta ya prorata ya',
    prorataAmount: '2,50 $ sambu na ngonda yonso bikala',
    prorataTail: 'tii na nsuka.',
  },
  newsletter: {
    title: 'Zaba bansangu ya kukula ya Optimus',
    subtitle:
      'Baka bansangu ya mpa ya CAEX, kufuta na Mobile Money ye kuzibula ba compte ya mpa.',
    placeholder: 'E-mail naku',
    cta: 'Sonika zina',
    consent: 'Mu ndimaka kubaka bansangu ya kisalu Optimus (CAEX).',
    errEmail: 'Sonika e-mail ya mbote.',
    errConsent: 'Ndima kisika sambu na kubaka bansangu ya Optimus.',
    okPrefix: 'Matondo, e-mail ',
    okSuffix: ' yasonama sambu na kulanda kubasika ya Optimus.',
  },
  footer: {
    productOf: 'Kima ya CAEX',
    desc: 'Nzila ya kulunda stock, buteki ye kulanda na ntangu yonso sambu na bamumbongo yonso. Ya kieleka, ya pete ye ya lutaninu.',
    colProduct: 'Kima',
    linkFeatures: 'Bisalu',
    linkPricing: 'Ntalu Pro & ProMax',
    linkAssistant: 'Nsadisi Optimus',
    colInfo: 'Bansangu',
    chooseLanguage: 'Sola ndinga',
    terms: 'Minsiku ya kusadila',
    privacy: 'Nsiku ya kubumba kinsweki',
    help: 'Lusadisu ye lusungidiku',
    copyright: '© 2026 Optimus — Kima ya CAEX. Banzila bionso bilundama.',
  },
  info: {
    termsTitle: 'Minsiku ya kusadila',
    termsSub: 'Minsiku ya kusadila logiciel Optimus, kima ya CAEX.',
    termsUpdated: 'Nsoba ya nsuka : ngonda 12, 2026',
    privacyTitle: 'Nsiku ya kubumba kinsweki',
    privacySub: 'Lutaninu ye bukengedi ya bansangu ya mumbongo naku.',
    privacyUpdated: 'Nsoba ya nsuka : ngonda 12, 2026',
    helpTitle: 'Lusadisu ye lusungidiku',
    helpSub: 'Bimvutu ya pwelele ye lusadisu sambu na équipe naku.',
    helpUpdated: 'Lusadisu Optimus · Kima ya CAEX',
    faqHeading: 'Biuvu biyulama mingi',
    supportHeading: 'Sonika lusadisu ya Optimus',
    fullName: 'Zina yonso',
    fullNamePh: 'Zina naku',
    shopName: 'Zina ya butiki (kana nge zola)',
    shopNamePh: 'Ex. Butiki Kivu',
    email: 'E-mail',
    subject: 'Kikuma',
    message: 'Nsangu naku',
    messagePh: 'Tendula kiuvu to mpasi naku...',
    send: 'Tinda nsangu',
    subjectOptions: [
      'Kuzibula Pro / ProMax',
      'Kukota to mot de passe',
      'Stock, buteki to bima',
      'Kiuvu yankaka',
    ],
  },
  auth: {
    loginTab: 'Kota',
    registerTab: 'Sala compte',
    loginTitle: 'Kukota',
    registerTitle: 'Kusonika zina',
    teamLoginTitle: 'Console Équipe CAEX',
    teamSetupTitle: 'Kuyidika Admin',
    email: 'E-mail',
    password: 'Mot de passe',
    fullName: 'Zina yonso',
    shopName: 'Zina ya mumbongo',
    phone: 'Telefone',
    signIn: 'Kota',
    createAccount: 'Sala compte yame',
    teamPrompt: 'Nsadi ya équipe Optimus (CAEX)?',
    shopType: 'Mutindu ya mumbongo',
    checking: 'Kutala...',
    loginSubtitle: 'Mbote diaka, kota mu compte yaku.',
    registerSubtitle: 'Yantika mumbongo yaku ye bilumbu 14 ya kumeka ya ofele.',
    noAccount: 'Kena na compte ve?',
    hasAccount: 'Una na compte?',
  },
  workspace: {
    dashboard: 'Tableau ya kulanda',
    products: 'Bima',
    sales: 'Buteki',
    purchases: 'Busumbi',
    debts: 'Bamfuka ya basumbi',
    inventory: 'Inventaire',
    assistant: 'Nsadisi Optimus',
    admin: 'Équipe & licence',
    profile: 'Profil',
    home: 'Luyantiku',
    logout: 'Basika',
    trialLabel: 'Kumeka ya ofele (bilumbu 14)',
    patronRole: 'Mfumu',
    employeRole: 'Nsadi',
    switchToDark: 'Soba ku mpimpa',
    switchToLight: 'Soba ku nsemo',
    openingWorkspace: 'Kuzibula kisika kiaku…',
  },
};

export const TRANSLATIONS: Record<AppLang, TranslationDict> = {
  en: EN,
  fr: FR,
  kg: KG,
  sw: SW,
  ln: LN,
  lua: LUA,
};

const STORAGE_KEY = 'optimus_lang';

interface I18nContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'fr',
  setLang: () => undefined,
  t: FR,
});

function readInitialLang(): AppLang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as AppLang | null;
    if (saved && saved in TRANSLATIONS) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'fr';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(readInitialLang);

  const setLang = (next: AppLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t: TRANSLATIONS[lang] }),
    [lang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

interface LanguageSwitcherProps {
  variant?: 'light' | 'dark';
}

export function LanguageSwitcher({ variant = 'light' }: LanguageSwitcherProps) {
  const { lang, setLang } = useI18n();
  const isDark = variant === 'dark';

  return (
    <label
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
        isDark
          ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
          : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#1E293B] hover:border-[#1D5BFF]'
      }`}
    >
      <Globe className="h-3.5 w-3.5 shrink-0" />
      <span className="sr-only">Langue</span>
      <select
        aria-label="Choisir la langue"
        value={lang}
        onChange={(e) => setLang(e.target.value as AppLang)}
        className={`w-auto max-w-[7.5rem] bg-transparent text-xs font-semibold focus:outline-none cursor-pointer sm:max-w-none ${
          isDark ? 'text-white [&>option]:text-[#0B122E]' : 'text-[#1E293B]'
        }`}
      >
        {LANG_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FooterLanguageBar() {
  const { lang, setLang, t } = useI18n();

  return (
    <div className="border-t border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-6 py-5 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
          <Globe className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>{t.footer.chooseLanguage}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs">
          {LANG_OPTIONS.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                aria-pressed={active}
                className={`whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'font-semibold text-[#28C6FF] underline underline-offset-4'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
