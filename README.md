# Isara v0.1.0

Le tableau de bord de nos applications : version actuelle, liens, téléchargements APK/EXE, historique des versions et feuille de route. C'est une PWA installable sur téléphone et sur PC, hébergée sur GitHub Pages.

## Mise en ligne (une seule fois)

1. Crée un dépôt GitHub (par exemple `isara`) et dépose tout le contenu de ce dossier à sa racine, **y compris le dossier caché `.github`**.
2. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. Pousse sur la branche `main`. L'onglet **Actions** lance « Déployer Isara sur GitHub Pages ».
4. Le site est à l'adresse `https://<ton-compte>.github.io/isara/`.

Sur Android (Chrome) : menu ⋮ → **Installer l'application**. Sur iPhone (Safari) : Partager → **Sur l'écran d'accueil**. Sur PC (Chrome/Edge) : icône d'installation dans la barre d'adresse.

## Ajouter un APK ou un EXE

1. Dépose le fichier dans `telechargements/<appli>/` (voir `telechargements/LISEZMOI.md`).
2. Dans `data/apps.json`, remplis le champ `fichier` de la plateforme :

```json
"telechargements": [
  { "plateforme": "Windows", "fichier": "telechargements/insomnia/Insomnia-1.4-setup.exe" }
]
```

Fichier de plus de 100 Mo : mets-le dans une Release GitHub et colle son lien `https://…` à la place.

## Ajouter le lien d'une PWA

Dans `data/apps.json`, champ `ouvrir` de l'appli :

```json
"ouvrir": "https://<ton-compte>.github.io/macroc/"
```

## Ajouter une nouvelle version d'une appli

1. Mets à jour le champ `version` de l'appli.
2. Ajoute un bloc **en haut** de sa liste `versions` (la plus récente en premier) :

```json
{
  "version": "0.10",
  "date": "8 déc. 2026",
  "titre": "Lot 10",
  "nouveautes": ["…"],
  "correctifs": ["…"]
}
```

`titre` est facultatif. La date est un texte libre (« ≈ 24 nov. 2026 » fonctionne).

## Feuille de route

Liste `feuille_de_route` de l'appli :

```json
{ "cible": "1.5", "statut": "prévu", "titre": "Copier-coller de clips" }
```

`statut` : `piste` (idée), `prévu`, `en cours` ou `fait`. `cible` est facultatif.

## Ajouter une appli

Copie le bloc d'une appli existante dans `apps`, change `id` (minuscules, sans espace, sert d'adresse : `#mon-appli`), `nom`, `couleur`, et `type` : `pwa` (versions 0.x) ou `exe` (APK/EXE, versions 1.x).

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
telechargements/         APK et EXE
.github/workflows/deploy.yml   déploiement GitHub Pages
```

## Historique d'Isara

- **0.1.0** (6 déc. 2026) : première version. Fiches des 8 applis, historique des versions repris du document fourni, feuille de route, emplacements APK/EXE, installation hors ligne, déploiement GitHub Actions.
