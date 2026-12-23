# Remise « Un par jour »

Prénom : Maeli

Sujet : Un mouvement par jour (onglet `mouvement`)

Fonction personnelle : Les raccourcis de l'icône. Un appui long (Android) ou un clic droit (Chrome sur ordinateur) sur l'icône de l'app installée propose « Article du jour » et « Mon carnet » (clé `shortcuts` de `manifest.json`). Chaque raccourci ouvre directement le bon écran : `index.html?vue=jour` et `index.html?vue=carnet`, lus au démarrage par `js/app.js`.

Application : https://oeuvre-maeli.techniques-graphiques.be/

Dépôt : https://github.com/Maeli-Dong/un-par-jour

Backend : PHP + MySQL (`api/carnet.php`, table `carnet` décrite dans `base/carnet.sql`, clé dans l'en-tête `X-Cle`)

Lecture du carnet (adresse publique) : https://oeuvre-maeli.techniques-graphiques.be/api/carnet.php

## Bonus réalisés

- Hors ligne, l'image des articles déjà vus reste visible (cache `mouvement-images-v1` dans `sw.js`, 30 images maximum), y compris les photos du carnet.
- Retirer un article du carnet, avec la clé : bouton « Retirer » sur chaque fiche du carnet (`DELETE api/carnet.php?id=…`, 401 sans clé, 404 si l'article n'existe pas).
- Modifier la note d'un article gardé, avec la clé : bouton « Modifier » (`PUT api/carnet.php?id=…`, mêmes règles que la note : obligatoire, 500 caractères maximum).
