# CLAUDE.md — Un mouvement par jour

## Lancer en local

1. Démarrer **Apache** (et MySQL) dans XAMPP.
2. Ouvrir http://localhost/maeli/un-par-jour/ (jamais en `file://`, le service worker ne marcherait pas).
3. Compiler le CSS : `npm install` (une seule fois), puis `npm run sass:watch` pendant le travail.
4. **Service worker** : il sert l'app depuis son cache. Une modification n'apparaît donc pas en rechargeant. Pendant le travail, cocher DevTools > Application > Service workers > « Update on reload ». Avant chaque mise en ligne, changer `CACHE_APP` dans `sw.js` (`v1` → `v2`…).

## Adresse en ligne

https://oeuvre-<!-- nom de l'espace -->.techniques-graphiques.be/

## Mettre en ligne (FTP)

Envoyer dans le dossier `oeuvre/` de l'espace, en gardant les dossiers :

- `index.html`, `manifest.json`, `sw.js`
- `css/style.css`, `js/app.js`, `icons/` (les 3 fichiers)
- `api/carnet.php`, et `en-ligne/identifiants.php` envoyé dans `oeuvre/api/` (sous le nom `identifiants.php`)

Ne pas envoyer : `scss/`, `node_modules/`, `base/`, les `.md`, `package*.json`, `secret.txt`, `api/identifiants.php` (version locale).

Une seule fois : importer `base/carnet.sql` dans le phpMyAdmin de l'espace.

Après chaque modification : changer `CACHE_APP` dans `sw.js`, puis renvoyer les fichiers modifiés.

## Fichiers et rôles

| Fichier / dossier | Rôle |
|---|---|
| `index.html` | La page : en-tête, 3 vues (Du jour, Carnet, Réglages), menu du bas |
| `js/app.js` | Le JavaScript de l'app (sans framework) |
| `scss/` | Sources Sass : `style.scss` importe les partiels (`_variables`, `_base`, un partiel par bloc BEM) |
| `css/style.css` | CSS compilé (ne pas modifier à la main) |
| `icons/icone.svg` | Dessin source de l'icône (sert aussi d'icône d'onglet) |
| `icons/icone-192.png`, `icons/icone-512.png` | Icônes de l'app, générées depuis le SVG |
| `manifest.json` | Rend l'app installable : nom, icônes, couleurs, `standalone`, et les 2 raccourcis de l'icône (`?vue=jour`, `?vue=carnet`) |
| `sw.js` | Service worker écrit à la main : app en « cache d'abord » ; carnet et article du jour en « réseau d'abord » avec copie de secours ; images des articles vus en cache (30 max) |
| `api/carnet.php` | API du carnet : GET = lecture publique en JSON, POST = ajout avec l'en-tête `X-Cle` |
| `api/identifiants.exemple.php` | Modèle des identifiants (sans secret). À copier en `api/identifiants.php` (ignoré par Git) |
| `base/carnet.sql` | Structure de la table `carnet`, à importer dans phpMyAdmin |
| `en-ligne/identifiants.php` | Identifiants du serveur en ligne (ignoré par Git), à envoyer par FTP dans `oeuvre/api/` |
| `PILOTAGE.md` | Journal daté des séances (objectif, demandes à l'IA, échecs, corrections) |
| `REMISE.md` | Fiche de remise (adresses, backend, bonus) |

## Règles du projet

- JavaScript sans framework, sans bibliothèque.
- Chemins **relatifs** (`css/style.css`, pas `/css/style.css`) : le site est dans un sous-dossier en local et à la racine en ligne.
- Aucun secret dans le code ni dans Git : `api/identifiants.php`, `en-ligne/` et `secret.txt` sont dans `.gitignore`. La clé est tapée dans Réglages (localStorage) et envoyée dans l'en-tête `X-Cle`.
- Toute réponse de l'API est en JSON : `{ "data": ... }` ou `{ "erreur": ... }` (201, 400, 401, 405, 422, 500). Requêtes préparées.
- Le résumé Wikipédia est lu par la page, jamais par le PHP. Pas de boucle sur la liste (erreur 429).
- Titre du jour : jour 0 = mercredi 9 décembre 2026 = 1er titre ; `(numero % longueur + longueur) % longueur`.
- La liste des titres est lue sur la feuille Google, jamais recopiée.
- Contenu Wikipédia inséré avec `textContent`, jamais `innerHTML`.
