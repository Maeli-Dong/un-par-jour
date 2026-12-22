# Pilotage — Un mouvement par jour

Journal du projet : une entrée datée par séance de travail.

## Choix du backend

<!-- À compléter à l'étape 4 : quel backend, et pourquoi (séance 16, #choisir) -->

---

## 2026-12-22 — Mise en place

**Objectif** : comprendre la consigne, choisir la direction artistique, créer la structure du projet.

**Demandes à l'assistant** :
- Explication simple de la consigne de l'examen.
- Avis sur la direction artistique (planche d'enquête : photos d'archives, fil rouge, punaises, fond sombre).
- Création de la structure : index.html (3 vues), app.js (navigation entre les vues + lecture de `?vue=`), partiels Sass en BEM, .gitignore.

**Ce qui a marché / échoué** :
- Marché : la navigation entre les 3 vues avec le menu du bas, et l'ouverture directe d'une vue avec `?vue=carnet` (testé sur http://localhost/maeli/un-par-jour/).
- Marché : la compilation Sass (`npm run sass`), qui génère `css/style.css`.
- Vérifié avant le premier commit : aucun secret dans les fichiers. `api/identifiants.php` et `secret.txt` sont dans `.gitignore`.

**Corrections / ce que j'ai refusé** :
- Le message `@import` déprécié de Sass est masqué (`--silence-deprecation=import`), parce que la consigne demande des partiels avec `@import`.
<!-- À compléter avec tes mots si tu as refusé ou modifié une proposition -->
