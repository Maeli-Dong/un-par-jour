# Remise « Un par jour »

- **Prénom** : Maeli
- **Sujet** : Un mouvement par jour
- **Fonction personnelle** : Les raccourcis de l'icône (clé `shortcuts` de `manifest.json` : « Article du jour » → `?vue=jour`, « Mon carnet » → `?vue=carnet`)
- **Application** : https://oeuvre-<!-- NOM DE L'ESPACE -->.techniques-graphiques.be/
- **Dépôt** : <!-- https://github.com/.../... -->
- **Backend** : PHP + MySQL (`api/carnet.php`, table `carnet` décrite dans `base/carnet.sql`)
- **Lecture du carnet** : https://oeuvre-<!-- NOM DE L'ESPACE -->.techniques-graphiques.be/api/carnet.php

## Bonus réalisés

- Hors ligne, l'image des articles déjà vus reste visible (cache `mouvement-images-v1` dans `sw.js`, 30 images maximum).
