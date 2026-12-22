# CLAUDE.md — Un mouvement par jour

## Lancer en local

1. Démarrer **Apache** (et MySQL) dans XAMPP.
2. Ouvrir http://localhost/maeli/un-par-jour/ (jamais en `file://`, le service worker ne marcherait pas).
3. Compiler le CSS : `npm install` (une seule fois), puis `npm run sass:watch` pendant le travail.

## Adresse en ligne

https://oeuvre-<!-- nom de l'espace -->.techniques-graphiques.be/

## Fichiers et rôles

| Fichier / dossier | Rôle |
|---|---|
| `index.html` | La page : en-tête, 3 vues (Du jour, Carnet, Réglages), menu du bas |
| `js/app.js` | Le JavaScript de l'app (sans framework) |
| `scss/` | Sources Sass : `style.scss` importe les partiels (`_variables`, `_base`, un partiel par bloc BEM) |
| `css/style.css` | CSS compilé (ne pas modifier à la main) |
| `icons/` | Icônes de l'app (192 et 512 px) |
| `api/` | PHP du carnet (côté serveur) |
| `base/` | Structure de la base de données |

## Règles du projet

- JavaScript sans framework, sans bibliothèque.
- Chemins **relatifs** (`css/style.css`, pas `/css/style.css`) : le site est dans un sous-dossier en local et à la racine en ligne.
- Aucun secret dans le code ni dans Git : `api/identifiants.php` et `secret.txt` sont dans `.gitignore`.
- La liste des titres est lue sur la feuille Google, jamais recopiée.
- Contenu Wikipédia inséré avec `textContent`, jamais `innerHTML`.
