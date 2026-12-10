# Changelog

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).
Les entrées de l'historique renvoient au commit correspondant sur GitHub.

## [Non publié]

### Ajouté
- Tests E2E Gherkin (Cucumber) + Playwright, qui lancent Docker (PHP, photos de test) et Vite (`npm run test:e2e`).
- Workflow `tests.yml` : tests sur push (hors branches ayant une PR ouverte), sur pull request et en manuel.
- Normalisation des dates dans `api.php` : `YYYY-MM-DD`, `YYYY-MM`, saison `YYYY-MM-S` (`S` = `H` hiver, `P` printemps, `E` été, `A` automne ; `MM` = mois de référence pour le tri) ou `YYYY`. La ligne `Date` de `_info.md` est réécrite au format normalisé.
- Affichage des dates en français (`26 novembre 2024`, `printemps 2023`, `2023`).

### Modifié
- Tri des albums et sous-albums par date, jour compris, du plus récent au plus ancien (`compareDatesDesc` dans `src/utils.ts`). Les dates non reconnues sont classées en dernier.
- Les déploiements (`deploy.yml`, `deploy-chevalemoi.yml`) ne se lancent plus sur push : ils attendent la fin de « Tests E2E » sur `main` (`workflow_run`). Le lancement manuel déploie sans tests (bypass).
- Node 24 dans tous les workflows.
- Le build fonctionne sans `--mode` grâce aux variables par défaut de `.env`.
- Lightbox : la photo suivante pousse la précédente sur le côté (glissement gauche/droite selon le sens). Chaque photo occupe tout l'écran, ce qui évite les décalages avec des photos de tailles différentes. Remplace la transition View Transitions.

### Corrigé
- Le tri ignorait le jour : un album du 26 novembre pouvait apparaître après un album du 8 novembre.
- Une ligne `Date` vide (`- **Date** : `) capturait la ligne suivante comme date (`- **Auteur** :`). Les regex de lecture utilisent désormais `[ \t]*` au lieu de `\s*`, pour `Date`, `Auteur`, `Lieu` et `thumbnail`.

## Historique

### 2026-12-10

- [`d0f82ca`](https://github.com/totorobin/albums/commit/d0f82ca) — Tests E2E Gherkin + Playwright, workflows CI et normalisation des dates (branche `test-cucumber`).
- [`994d94f`](https://github.com/totorobin/albums/commit/994d94f) — Ajout du CHANGELOG et mise à jour de `.env`.

### 2026-11-12

- [`4d523eb`](https://github.com/totorobin/albums/commit/4d523eb) — Fusion de la PR #1 (branding).
- [`d13b58e`](https://github.com/totorobin/albums/commit/d13b58e), [`c56a47d`](https://github.com/totorobin/albums/commit/c56a47d), [`b35d2a7`](https://github.com/totorobin/albums/commit/b35d2a7), [`9d9d775`](https://github.com/totorobin/albums/commit/9d9d775), [`1d70e81`](https://github.com/totorobin/albums/commit/1d70e81) — Ajustements du déclenchement manuel des workflows de déploiement.
- [`485fc80`](https://github.com/totorobin/albums/commit/485fc80) — Gestion du branding : thèmes `maud` et `chevalemoi` (CSS et favicons), fichiers `.env` par marque, Docker (`Dockerfile`, `docker-compose.yml`, `entrypoint.sh`), second workflow de déploiement `deploy-chevalemoi.yml`.
- [`b8365d6`](https://github.com/totorobin/albums/commit/b8365d6) — Utilisation des miniatures pour les dossiers ; début des transitions.

### 2026-11-11

- [`bc5e13d`](https://github.com/totorobin/albums/commit/bc5e13d) — Photos d'un album prises dans un sous-dossier (`api.php`).

### 2026-11-10

- [`8ef7661`](https://github.com/totorobin/albums/commit/8ef7661) — Rendu paresseux des images (`LazyPictureRenderer`) et lightbox (`LightboxViewer`).
- [`07f6811`](https://github.com/totorobin/albums/commit/07f6811) — Message de chargement en début de page.
- [`214a3f7`](https://github.com/totorobin/albums/commit/214a3f7) — Navigation au swipe dans l'album.
- [`a60788d`](https://github.com/totorobin/albums/commit/a60788d) — Génération de miniatures, v4 (routeur et chargement des albums).
- [`2a96b68`](https://github.com/totorobin/albums/commit/2a96b68) — Génération de miniatures, v3.
- [`f308b5e`](https://github.com/totorobin/albums/commit/f308b5e) — Génération de miniatures, v2 : composant `AlbumGrid`, `src/utils.ts`.
- [`2f4eccb`](https://github.com/totorobin/albums/commit/2f4eccb) — Changement de look et génération de miniatures (`generate_thumbs.php`).

### 2026-11-09

- [`cb14274`](https://github.com/totorobin/albums/commit/cb14274) — Mise à jour du déploiement (`deploy.yml`, `tsconfig.json`).
- [`dd5f6c4`](https://github.com/totorobin/albums/commit/dd5f6c4) — Première version : application Vue 3 + Vite qui affiche les albums de `photos/` via `api.php`, avec déploiement FTP.
