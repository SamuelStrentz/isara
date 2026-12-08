# Isara

## À venir
- Piste : notification sur le téléphone quand une appli publie une nouvelle version

## 0.4.1 — 2026-12-08 — Logos des applis
### Nouveautés
- Logo de chaque appli affiché à la place de la première lettre
- isara.yml envoie automatiquement le logo trouvé dans le dépôt de l'appli (fichier PNG contenant « icon »)
- Ajout, changement ou retrait du logo à la main depuis l'éditeur ; un logo ajouté à la main n'est jamais remplacé par la publication automatique
### Correctifs
- Un logo modifié s'affiche sans attendre la vidange du cache

## 0.4.0 — 2026-12-08 — Catégories et applis partagées
### Nouveautés
- Accueil séparé en Logiciels PC, Applications mobiles et Applications web ; une appli PC + Android apparaît dans les deux, comptée une seule fois
- Filtres PC, Mobile et Web
- Publication possible depuis un autre compte GitHub, vers SamuelStrentz/isara par défaut
### Correctifs
- Le CHANGELOG met à jour l'appli existante (reconnue par son nom ou son dépôt) au lieu d'en créer une deuxième
- Les doublons déjà créés sont fusionnés automatiquement au déploiement

## 0.3.1 — 2026-12-07 — Correctifs de publication
### Correctifs
- isara.yml vérifie d'abord que le jeton peut écrire dans Isara et donne la marche à suivre au lieu de réessayer en boucle
- isara.yml n'utilise plus les identifiants du dépôt de l'appli (persist-credentials désactivé)
- Déploiement d'Isara avec upload-pages-artifact v4

## 0.3.0 — 2026-12-07 — Mise à jour automatique
### Nouveautés
- Les applis publient elles-mêmes leurs versions sur Isara depuis leur CHANGELOG.md, grâce au workflow isara.yml
- Envoi automatique des APK et EXE déposés dans le dossier livrables/ d'une appli
- Isara a son propre CHANGELOG.md et sa fiche dans le tableau
- Mention « Mise à jour automatique » sur les fiches des applis reliées

## 0.2.0 — 2026-12-06 — Édition depuis le site
### Nouveautés
- Modification de tout le site depuis Isara : fiches, versions, notes, feuille de route, applis et textes de l'accueil
- Envoi des APK et EXE depuis le téléphone ou le PC, jusqu'à 95 Mo
- Connexion à GitHub par jeton personnel, gardé sur l'appareil
- Historique de Reflex

## 0.1.0 — 2026-12-06 — Première version
### Nouveautés
- Fiches des applis avec version, liens, historique et feuille de route
- PWA installable et utilisable hors ligne, avec le logo Isara
- Déploiement sur GitHub Pages par GitHub Actions
