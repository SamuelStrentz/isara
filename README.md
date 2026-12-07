# Isara v0.3.0

Le tableau de bord de nos applications : version actuelle, liens, téléchargements APK/EXE, historique des versions et feuille de route. C'est une PWA installable sur téléphone et sur PC, hébergée sur GitHub Pages.

## Mise en ligne (une seule fois)

1. Crée un dépôt GitHub (par exemple `isara`) et dépose tout le contenu de ce dossier à sa racine, **y compris le dossier caché `.github`**.
2. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. Pousse sur la branche `main`. L'onglet **Actions** lance « Déployer Isara sur GitHub Pages ».
4. Le site est à l'adresse `https://<ton-compte>.github.io/isara/`.

Sur Android (Chrome) : menu ⋮ → **Installer l'application**. Sur iPhone (Safari) : Partager → **Sur l'écran d'accueil**. Sur PC (Chrome/Edge) : icône d'installation dans la barre d'adresse.

## Modifier le site depuis le téléphone ou le PC

Tout se modifie depuis Isara : fiches, versions, notes, feuille de route, ajout d'applis, textes de l'accueil, et envoi des APK/EXE. Chaque enregistrement écrit dans le dépôt GitHub, puis le site public se met à jour tout seul en 1 à 2 minutes.

### 1. Créer le jeton GitHub (une fois, environ 2 minutes)

Le jeton est une clé qui permet à Isara d'écrire dans **ce dépôt uniquement**.

1. Sur github.com, connecté : clique sur ta photo en haut à droite → **Settings**.
2. Tout en bas du menu de gauche : **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Remplis :
   - **Token name** : `Isara`
   - **Expiration** : 1 an, par exemple (tu en recréeras un ensuite).
   - **Repository access** : **Only select repositories**, puis choisis le dépôt d'Isara.
   - **Permissions** → **Repository permissions** → **Contents** : **Read and write**. Ne touche à rien d'autre.
4. **Generate token**, puis copie le jeton (il commence par `github_pat_`). GitHub ne le montre qu'une fois.

### 2. Connecter Isara

1. Sur le site, en bas de page : **Modifier le site**.
2. Compte et dépôt sont pré-remplis. Colle le jeton, puis **Tester et enregistrer**.
3. Un bouton **Modifier** apparaît sur chaque fiche, et **+ Ajouter une appli** sur l'accueil.

Fais-le sur chaque appareil (téléphone, PC) : le jeton reste sur l'appareil, il n'est jamais publié. Sur un appareil prêté, utilise **Oublier le jeton sur cet appareil** dans Réglages. Si tu perds le téléphone, supprime le jeton sur GitHub (même page qu'à l'étape 1).

### 3. Ajouter un APK ou un EXE

Dans **Modifier** → **Téléchargements** : **Choisir un fichier**, puis **Enregistrer**. Le fichier part dans `telechargements/<appli>/` et le bouton de téléchargement apparaît sur la fiche.

Limite : 95 Mo par fichier (GitHub refuse au-delà de 100 Mo). Pour un fichier plus lourd, crée une **Release** sur GitHub (lien dans l'éditeur), glisse le fichier dedans, publie, puis copie le lien du fichier et colle-le dans **Fichier ou lien**.

### 4. Ajouter une version

**Modifier** → **+ Nouvelle version (en haut)** : numéro, date, nouveautés et correctifs (une ligne par élément). Pense à mettre à jour **Version actuelle** dans la fiche.

## Mise à jour automatique depuis les applis

Chaque appli peut publier elle-même ses nouvelles versions sur Isara : il suffit que son dépôt contienne un `CHANGELOG.md` et le workflow `isara.yml`. À chaque modification du CHANGELOG (ou d'un fichier de `livrables/`), le workflow lit les versions, les fusionne dans `data/apps.json` d'Isara, y copie l'APK ou l'EXE, puis Isara se redéploie. Le détail pas à pas est dans `modele-appli/LISEZMOI.md`.

Isara suit la même règle : son propre `CHANGELOG.md` est intégré à chaque déploiement, et Isara a sa fiche dans le tableau.

## Modifier à la main (facultatif)

Tout est aussi dans `data/apps.json`. Une version :

```json
{ "version": "0.10", "date": "8 déc. 2026", "titre": "Lot 10", "nouveautes": ["…"], "correctifs": ["…"] }
```

Une étape de feuille de route : `{ "cible": "1.5", "statut": "prévu", "titre": "…" }`, avec `statut` parmi `piste`, `prévu`, `en cours`, `fait`.

## Publier une nouvelle version d'Isara

Les changements de `data/apps.json` apparaissent tout seuls. Si tu modifies le code (HTML, CSS, JS), change aussi le numéro dans `sw.js` (`VERSION`) et dans `js/app.js` (`ISARA_VERSION`) : les téléphones afficheront « Une nouvelle version d'Isara est prête ».

Le workflow vérifie que `apps.json` est un JSON valide avant de publier : si l'action échoue à cette étape, il manque souvent une virgule ou un guillemet.

## Contenu

```
index.html               page unique
css/style.css            mise en forme
js/app.js                affichage et navigation
data/apps.json           toutes les données (à éditer)
sw.js                    service worker (hors ligne, mises à jour)
manifest.webmanifest     installation comme appli
icons/                   logo et icônes
telechargements/         APK et EXE (un dossier par appli)
scripts/integrer.mjs     intégration d'un CHANGELOG.md dans apps.json
modele-appli/            workflow et prompt à reprendre dans chaque appli
CHANGELOG.md             historique d'Isara
.github/workflows/deploy.yml   déploiement GitHub Pages
```

## Historique d'Isara

- **0.3.0** (7 déc. 2026) : mise à jour automatique depuis le CHANGELOG.md de chaque appli, APK/EXE compris ; CHANGELOG et fiche d'Isara. Le détail est dans `CHANGELOG.md`.
- **0.2.0** (6 déc. 2026) : modification de tout le site depuis Isara (fiches, versions, feuille de route, applis, textes), envoi des APK/EXE dans le dépôt, historique de Reflex.
- **0.1.0** (6 déc. 2026) : première version. Fiches des 8 applis, historique des versions repris du document fourni, feuille de route, emplacements APK/EXE, installation hors ligne, déploiement GitHub Actions.
