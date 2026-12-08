# Relier une appli à Isara (mise à jour automatique)

Une fois relié, il suffit de pousser un CHANGELOG.md à jour dans le dépôt de l'appli : Isara affiche la nouvelle version, ses notes et, s'il y en a un, le nouvel APK ou EXE. Plus rien à saisir à la main.

## Étape 1 : mettre Isara en v0.3.0 (une fois)

Dans le dépôt d'Isara, remplace tous les fichiers par ceux du zip v0.4.0, **sauf `data/apps.json` et le dossier `telechargements/`** : ils contiennent tes modifications faites depuis le site. Pousse. La fiche « Isara » apparaît toute seule après le déploiement.

## Étape 2 : créer le jeton d'envoi (une fois, 2 minutes)

C'est un deuxième jeton, réservé aux applis. Il ne sert qu'à écrire dans le dépôt d'Isara.

1. github.com → ta photo → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Token name** : `Isara-auto`. **Expiration** : la plus longue proposée (note la date : il faudra le renouveler).
3. **Repository access** : **Only select repositories** → le dépôt d'Isara uniquement.
4. **Permissions** → **Repository permissions** → **Contents** : ouvre la liste et choisis **Read and write**. Attention, GitHub propose **Read-only** par défaut : avec ce réglage, la publication est refusée (erreur 403).
5. **Generate token** et copie-le (`github_pat_…`).

## Étape 3 : dans chaque dépôt d'appli (5 minutes par appli)

1. **Le secret** : Settings → **Secrets and variables** → **Actions** → **New repository secret**. Nom : `ISARA_TOKEN`. Valeur : le jeton de l'étape 2.
2. **Le workflow** : Add file → **Create new file**. Nom : `.github/workflows/isara.yml`. Contenu : copie celui de `modele-appli/.github/workflows/isara.yml`. Commit. Rien à modifier dedans.
3. **Le CHANGELOG** : colle le prompt de `PROMPT-CHANGELOG.md` dans la conversation de l'appli, puis dépose le `CHANGELOG.md` obtenu à la racine du dépôt. Ce dépôt déclenche la première publication.
4. **Vérifier** : onglet **Actions** du dépôt → « Publier sur Isara » doit être vert. Une à deux minutes plus tard, la fiche est à jour sur Isara.

Le CHANGELOG remplace l'historique saisi à la main pour les versions qu'il contient. Les autres sont gardées.

### Si le nom du dépôt n'est pas celui de l'appli

Le workflow prend le nom du dépôt comme identifiant : « Macroc » → `macroc`, « Oenoleptica » → `oenoleptica`. Les identifiants d'Isara sont : `insomnia`, `scribis`, `macroc`, `reflex`, `oenoleptica`, `ostel`, `laubre`, `oeniscan`.

Si ça ne correspond pas, va dans Settings → Secrets and variables → Actions → onglet **Variables** → **New repository variable** : `ISARA_APPLI` = l'identifiant. Le workflow publie vers `SamuelStrentz/isara` par défaut. Si le dépôt d'Isara change un jour de nom, crée une variable `ISARA_DEPOT` (par exemple `moncompte/isara`).

## APK et EXE (Insomnia, Scribis…)

Dépose le fichier dans un dossier `livrables/` à la racine du dépôt de l'appli, avec le numéro dans le nom (`livrables/Scribis-1.2.0.apk`). Au prochain envoi, Isara le copie, remplace l'ancien et met à jour le bouton de téléchargement. Garde un seul fichier par type dans `livrables/`. Au-delà de 95 Mo, le fichier est ignoré : mets-le dans une Release GitHub et colle son lien dans Isara.

## En cas de problème

- **Croix rouge « ISARA_TOKEN est absent »** : refais l'étape 3.1 (le nom doit être exactement `ISARA_TOKEN`).
- **« Impossible d'ouvrir … »** : le jeton a expiré ou n'a pas le droit Contents : Read and write sur le dépôt d'Isara. Recrée-le (étape 2) et remplace le secret partout.
- **« aucune version trouvée »** : les titres du CHANGELOG doivent ressembler à `## 0.10 — 2026-12-08`.
- **Le site d'Isara ne se met pas à jour** : onglet Actions du dépôt d'Isara → « Déployer Isara sur GitHub Pages » doit être vert.
- **Relancer à la main** : Actions → « Publier sur Isara » → **Run workflow**.

## Publier depuis un autre compte GitHub (applis de ta conjointe)

Ses dépôts peuvent publier sur ton Isara exactement comme les tiens. Le workflow vise `SamuelStrentz/isara`, quel que soit le compte qui le lance.

1. **Toi** : donne-lui la valeur de ton jeton `Isara-auto`, par un canal privé. Il ne permet que d'écrire dans Isara.
2. **Elle, dans chacun de ses dépôts** : refais l'étape 3. Ajoute le secret `ISARA_TOKEN` avec ce jeton, copie `.github/workflows/isara.yml` et ajoute le `CHANGELOG.md`.
3. Facultatif, pour qu'elle modifie aussi Isara depuis le site : elle colle ce même jeton dans **Modifier le site** sur son téléphone.

Ses applis apparaissent dans Isara au premier envoi. Les publications portent ton nom dans l'historique du dépôt Isara, puisque le jeton est le tien.
