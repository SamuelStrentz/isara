# Prompt à coller dans la conversation de chaque appli

Copie tout le bloc ci-dessous dans la conversation où l'appli a été développée.

---

Je centralise toutes mes applis dans un tableau de bord, Isara, qui se met à jour tout seul à partir d'un fichier CHANGELOG.md présent à la racine du dépôt de chaque appli. J'ai besoin de deux choses.

**1. Crée maintenant le fichier `CHANGELOG.md`** avec tout l'historique des versions de cette appli, depuis la première, en suivant exactement ce format :

```markdown
# NomDeLAppli

## À venir
### 1.0
- Amélioration prévue pour la 1.0
- Piste : idée évoquée mais pas encore décidée

## 0.10 — 2026-12-08 — Lot 10
### Nouveautés
- Une nouveauté par ligne, en phrase courte
### Correctifs
- Un correctif par ligne

## 0.9 — 2026-12-02 — Lot 9
### Nouveautés
- …
```

Règles :
- La version la plus récente en haut, juste après la section « À venir ».
- Titre de version : `## numéro — date — titre`. Date au format AAAA-MM-JJ (si tu ne connais que le mois, prends le 1er ; si elle est approximative, prends ta meilleure estimation). Le titre est facultatif (`## 0.9 — 2026-12-02` suffit).
- Numérotation : 0.x pour une PWA ; 1.x pour une appli livrée avec un exécutable (APK ou EXE).
- Seulement deux sous-titres possibles : `### Nouveautés` et `### Correctifs`. N'en mets pas un s'il est vide.
- Des puces `- ` simples, une idée par puce, pas de tableau, pas d'emoji. Les sous-puces sont acceptées mais à éviter.
- Section `## À venir` (facultative) : les améliorations prévues, avec `### numéro` pour une version visée si on la connaît ; préfixe `Piste : ` pour une idée pas encore décidée, `En cours : ` pour ce qui est commencé.
- N'invente rien : si tu n'as pas l'information, ne mets pas la ligne.

**2. À chaque nouvelle version que tu me livres à partir de maintenant**, ajoute sa section en haut du CHANGELOG.md (et mets à jour « À venir »), dans le même lot de fichiers que le code. Le numéro de version affiché dans l'appli doit être le même que celui du CHANGELOG.

Si l'appli produit un APK ou un EXE, dis-moi de le déposer dans le dossier `livrables/` à la racine du dépôt, nommé avec son numéro de version (par exemple `livrables/MonAppli-1.5.0.apk`), en ne gardant que la dernière version de chaque type.

Donne-moi enfin le CHANGELOG.md complet, prêt à être copié.
