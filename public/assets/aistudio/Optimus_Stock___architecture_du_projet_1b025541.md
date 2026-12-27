# Optimus Stock : architecture du projet

Gestion de stock pour petits commerces · un projet de CAEX · version 2 de conception, à valider · le nom « Optimus » reste provisoire (vérification de marque à faire).

**Choix retenus.** L’application fonctionne uniquement avec une connexion Internet. Le patron ajoute les marchandises et le système génère l’identifiant. Le patron et l’employé gèrent les dettes (reste à payer et date limite). Offre étudiée : Pro 4 $ par mois payé à l’année, Max +3 $ par mois avec l’assistant. Tarifs à valider par le comité. À l’expiration : lecture seule avec export, sans suppression des données (hypothèse).

[Architecture](#archi)[Cas d’utilisation](#cu)[Classes](#classes)[Séquences](#seq)[États](#etats)[MCD](#mcd)[MLD](#mld)[Règles](#regles)

## 1. Architecture globale

Application web installable, toujours connectée. Un seul serveur sert tous les commerces, avec des données isolées par organisation.

```mermaid
flowchart TB
 subgraph Client["Téléphone du commerçant"]
  PWA["Application web Commerce"]
 end
 subgraph Serveur["Serveur Optimus"]
  API["API REST Django"]
  CORE["Noyau : comptes, licences, audit"]
  STOCK["Moteur de stock"]
  DETTE["Module dettes"]
  ASSIST["Module Assistant (offre Max)"]
 end
 PG[("PostgreSQL, isolation par organisation")]
 IA["Service d’IA externe"]
 MM["Mobile Money, à intégrer"]
 PWA ---|HTTPS, connexion requise| API
 API --> CORE
 API --> STOCK
 API --> DETTE
 API --> ASSIST
 CORE --> PG
 STOCK --> PG
 DETTE --> PG
 ASSIST -->|outils de lecture| STOCK
 ASSIST -->|outils de lecture| DETTE
 ASSIST --> IA
 CORE -.-> MM
```

## 2. Diagramme de cas d’utilisation

Seul le patron ajoute des marchandises, voit les marges et gère les employés. Le patron et l’employé gèrent les dettes.

```mermaid
flowchart LR
 P(["Patron"])
 E(["Employé"])
 A(["Admin CAEX"])
 M(["Assistant Optimus Max"])
 subgraph SYS["Optimus Stock"]
  u1(["Gérer les produits"])
  u2(["Enregistrer une vente"])
  u3(["Gérer les dettes : reste et date limite"])
  u4(["Ajouter des marchandises"])
  u5(["Faire l’inventaire"])
  u6(["Consulter le résumé du jour"])
  u7(["Voir les marges"])
  u8(["Gérer les employés"])
  u9(["Exporter les données"])
  u10(["Interroger l’assistant"])
  u11(["Gérer licences et paiements"])
 end
 P --- u1
 P --- u3
 P --- u4
 P --- u2
 P --- u6
 P --- u7
 P --- u8
 P --- u9
 P --- u10
 E --- u2
 E --- u3
 E --- u5
 E --- u6
 A --- u11
 u10 --- M
```

## 3. Diagramme de classes

L’identifiant du produit est généré par le système. Le stock est calculé à partir des mouvements. Le reste d’une dette est calculé à partir de ses remboursements.

```mermaid
classDiagram
 class Organisation{+id +nom +type +devise}
 class Utilisateur{+id +nom +role +actif}
 class Licence{+formule +optionMax +etat +echeance}
 class PaiementAbonnement{+montantUSD +periode +valide}
 class Categorie{+nom}
 class Produit{+id +codeProduit +nom +prixAchat +prixVente +seuilAlerte +stock()}
 class Conditionnement{+nom +facteur}
 class MouvementStock{+type +quantite +date +motif +source}
 class Client{+nom +telephone +totalDu()}
 class Fournisseur{+nom +telephone}
 class Vente{+numero +date +total +statut}
 class LigneVente{+quantite +prixUnitaire}
 class Paiement{+montant +mode +date}
 class AjoutMarchandise{+date +total +note}
 class LigneAjout{+quantite +prixAchat}
 class Inventaire{+date +statut}
 class LigneInventaire{+qteComptee +ecart}
 class Dette{+montantInitial +reste +dateLimite +statut +enRetard()}
 class Remboursement{+montant +date +mode}
 class JournalAudit{+action +ancien +nouveau +date}
 class Conversation{+ouverteLe}
 class Message{+role +texte +date}
 Organisation "1" --> "*" Utilisateur : emploie
 Organisation "1" --> "1" Licence : détient
 Licence "1" --> "*" PaiementAbonnement : reçoit
 Organisation "1" --> "*" Produit : gère
 Categorie "1" --> "*" Produit : classe
 Produit "1" --> "*" Conditionnement : possède
 Produit "1" --> "*" MouvementStock : subit
 Fournisseur "1" --> "*" AjoutMarchandise : fournit
 Utilisateur "1" --> "*" AjoutMarchandise : enregistre
 AjoutMarchandise "1" --> "*" LigneAjout : contient
 Produit "1" --> "*" LigneAjout : concerne
 Client "1" --> "*" Vente : achète
 Vente "1" --> "*" LigneVente : contient
 Produit "1" --> "*" LigneVente : concerne
 Vente "1" --> "*" Paiement : réglée par
 Client "1" --> "*" Dette : doit
 Vente "1" --> "0..1" Dette : peut créer
 Dette "1" --> "*" Remboursement : reçoit
 Inventaire "1" --> "*" LigneInventaire : contient
 LigneVente ..> MouvementStock : génère
 LigneAjout ..> MouvementStock : génère
 LigneInventaire ..> MouvementStock : génère
 Utilisateur "1" --> "*" JournalAudit : produit
 Utilisateur "1" --> "*" Conversation : ouvre
 Conversation "1" --> "*" Message : contient
```

## 4. Diagrammes de séquence

**Ajout de marchandises par le patron.** Le serveur crée l’identifiant et refuse l’opération s’il n’y a pas de connexion.

```mermaid
sequenceDiagram
 actor P as Patron
 participant A as Application web
 participant S as Serveur Optimus
 participant B as Base de données
 P->>A: Saisit la marchandise : nom, quantité, prix
 A->>S: Envoie la demande
 S->>S: Vérifie la licence, le rôle patron et les champs
 S->>B: Crée ou retrouve le produit avec un identifiant généré
 S->>B: Enregistre l’ajout et le mouvement d’entrée
 B-->>S: Confirme
 S-->>A: Renvoie l’identifiant et le nouveau stock
 A-->>P: Affiche la confirmation
```

**Dette : enregistrement puis remboursement.** Le reste et la date limite sont visibles pour le patron et l’employé.

```mermaid
sequenceDiagram
 actor U as Patron ou employé
 participant A as Application web
 participant S as Serveur Optimus
 participant B as Base de données
 U->>A: Saisit le débiteur, le montant et la date limite
 A->>S: Envoie la dette
 S->>S: Vérifie la licence et les droits
 S->>B: Enregistre la dette avec reste égal au montant
 S-->>A: Confirme
 Note over U,B: Plus tard, le débiteur paie une partie
 U->>A: Enregistre un remboursement
 A->>S: Envoie le montant
 S->>S: Refuse si le montant dépasse le reste
 S->>B: Ajoute le remboursement et recalcule le reste
 S-->>A: Nouveau reste et statut
 A-->>U: Affiche le reste et la date limite
```

**Question à l’assistant Max.** Les chiffres viennent de requêtes sur la base, jamais d’une estimation de l’IA.

```mermaid
sequenceDiagram
 actor P as Patron
 participant A as Application
 participant S as Serveur Optimus
 participant O as Outils de lecture
 participant IA as Service d’IA
 P->>A: Quels produits dois-je racheter ?
 A->>S: Envoie la question
 S->>S: Vérifie Pro actif, Max actif, quota et droits
 S->>IA: Question et liste des outils autorisés
 IA-->>S: Demande l’outil stock bas
 S->>O: Exécute la requête pour cette organisation
 O-->>S: Résultat chiffré
 S->>IA: Transmet le résultat
 IA-->>S: Réponse rédigée
 S->>S: Écrit au journal d’audit
 S-->>A: Réponse
 A-->>P: Affiche la réponse
```

## 5. Diagrammes d’états

**Licence**

```mermaid
stateDiagram-v2
 state "Expirée, lecture seule" as Expiree
 state "Annulée, export seulement" as Annulee
 [*] --> Essai
 Essai --> Active : paiement annuel validé
 Essai --> Expiree : fin de l’essai
 Active --> Expiree : échéance dépassée
 Expiree --> Active : paiement validé
 Expiree --> Annulee : demande écrite
 Annulee --> [*]
```

**Dette**

```mermaid
stateDiagram-v2
 state "Partiellement payée" as Partielle
 state "En retard" as Retard
 state "Soldée" as Soldee
 [*] --> Ouverte
 Ouverte --> Partielle : remboursement partiel
 Ouverte --> Soldee : paiement total
 Partielle --> Soldee : reste égal à zéro
 Ouverte --> Retard : date limite dépassée
 Partielle --> Retard : date limite dépassée
 Retard --> Soldee : paiement total
 Soldee --> [*]
```

## 6. MCD (modèle conceptuel)

Un trait simple signifie « un », une patte d’oie signifie « plusieurs ». Lecture : un client peut avoir plusieurs dettes, une dette reçoit plusieurs remboursements.

```mermaid
erDiagram
 ORGANISATION ||--o{ UTILISATEUR : "emploie"
 ORGANISATION ||--|| LICENCE : "détient"
 LICENCE ||--o{ PAIEMENT_ABONNEMENT : "reçoit"
 ORGANISATION ||--o{ PRODUIT : "gère"
 CATEGORIE ||--o{ PRODUIT : "classe"
 PRODUIT ||--o{ CONDITIONNEMENT : "possède"
 PRODUIT ||--o{ MOUVEMENT_STOCK : "subit"
 FOURNISSEUR ||--o{ AJOUT_MARCHANDISE : "fournit"
 UTILISATEUR ||--o{ AJOUT_MARCHANDISE : "enregistre"
 AJOUT_MARCHANDISE ||--o{ LIGNE_AJOUT : "contient"
 PRODUIT ||--o{ LIGNE_AJOUT : "concerne"
 CLIENT ||--o{ VENTE : "achète"
 VENTE ||--o{ LIGNE_VENTE : "contient"
 PRODUIT ||--o{ LIGNE_VENTE : "concerne"
 VENTE ||--o{ PAIEMENT : "réglée par"
 CLIENT ||--o{ DETTE : "doit"
 VENTE ||--o| DETTE : "peut créer"
 DETTE ||--o{ REMBOURSEMENT : "reçoit"
 INVENTAIRE ||--o{ LIGNE_INVENTAIRE : "contient"
 PRODUIT ||--o{ LIGNE_INVENTAIRE : "concerne"
 UTILISATEUR ||--o{ JOURNAL_AUDIT : "produit"
 UTILISATEUR ||--o{ CONVERSATION : "ouvre"
 CONVERSATION ||--o{ MESSAGE : "contient"
```

## 7. MLD (modèle logique relationnel)

Clé primaire soulignée, clé étrangère précédée de #. Toutes les tables métier portent `id_org` pour l’isolation entre commerces.

```
ORGANISATION(id_org, nom, type, devise)
UTILISATEUR(id_user, #id_org, nom, telephone, role, actif)
LICENCE(id_licence, #id_org, formule, option_max, etat, echeance)
PAIEMENT_ABONNEMENT(id_paiement, #id_licence, montant_usd, debut, fin, reference, #saisi_par, #valide_par)
CATEGORIE(id_cat, #id_org, nom)
PRODUIT(id_produit, #id_org, #id_cat, code_produit, nom, unite_base, prix_achat, prix_vente, seuil_alerte, actif)
CONDITIONNEMENT(id_cond, #id_produit, nom, facteur)
CLIENT(id_client, #id_org, nom, telephone)
FOURNISSEUR(id_four, #id_org, nom, telephone)
AJOUT_MARCHANDISE(id_ajout, #id_org, #id_four, #id_user, date_ajout, total, note)
LIGNE_AJOUT(id_ligne, #id_ajout, #id_produit, quantite, prix_achat)
VENTE(id_vente, #id_org, #id_client, #id_user, numero, date_vente, total, statut)
LIGNE_VENTE(id_ligne, #id_vente, #id_produit, quantite, prix_unitaire)
PAIEMENT(id_paiement, #id_vente, montant, mode, date_paiement)
DETTE(id_dette, #id_org, #id_client, #id_vente, #id_user, montant_initial, reste, date_limite, statut, cree_le)
REMBOURSEMENT(id_remb, #id_dette, #id_user, montant, mode, date_remb)
INVENTAIRE(id_inv, #id_org, #id_user, date_inv, statut)
LIGNE_INVENTAIRE(id_ligne, #id_inv, #id_produit, qte_comptee, ecart)
MOUVEMENT_STOCK(id_mvt, #id_org, #id_produit, #id_user, type, quantite, date_mvt, motif, source_type, source_id)
JOURNAL_AUDIT(id_audit, #id_org, #id_user, action, ancien, nouveau, date_action)
CONVERSATION(id_conv, #id_user, ouverte_le)
MESSAGE(id_msg, #id_conv, role, texte, date_msg)
```

## 8. Règles de conception

- **Connexion obligatoire.** Le serveur valide chaque opération en temps réel. Sans connexion, l’application l’indique et n’enregistre rien. Une coupure d’Internet bloque donc les ventes.
- **Identifiants générés.** Chaque produit reçoit un identifiant interne et un code lisible par organisation, par exemple PRD-000001 \[format à valider\]. Ils ne sont jamais saisis à la main.
- **Ajout de marchandises.** Réservé au patron. Chaque ajout crée un mouvement d’entrée avec l’utilisateur et la date.
- **Stock par journal.** Stock actuel = somme des mouvements. Une correction est un nouveau mouvement avec motif. Une vente qui rendrait le stock négatif est refusée.
- **Dettes.** Reste = montant initial moins les remboursements. Un remboursement supérieur au reste est refusé. Une dette dont la date limite est dépassée passe « En retard ». Patron et employé y ont accès. Les données des débiteurs restent minimales.
- **Droits.** Patron : produits, ajout de marchandises, marges, employés, export, assistant. Employé : ventes, inventaire, dettes, résumé du jour sans les marges. L’assistant hérite des droits de l’utilisateur.
- **Isolation et licence.** Chaque requête est limitée à l’organisation de la session. Le serveur vérifie l’état de la licence. Max exige un Pro actif et un quota mensuel \[à fixer après tests\].

Non couverts ici : diagramme de déploiement et maquettes d’écrans.