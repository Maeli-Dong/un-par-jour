# Pilotage — Un mouvement par jour

Journal du projet : une entrée datée par séance de travail.

## Choix du backend

**PHP + MySQL** (séances 10, 16 et 17).

Pourquoi :
- C'est le backend vu le plus souvent en cours : je peux expliquer chaque ligne.
- L'API est sur le même serveur que l'app (`api/` à côté de `index.html`) : pas de problème de CORS, et pas de service externe qui peut se mettre en pause (Supabase gratuit s'arrête après 7 jours sans activité) ou compter les appels (Airtable).
- Je choisis moi-même les codes de réponse (201, 400, 401, 405, 422) et le format `{ "data": ... }` / `{ "erreur": ... }`.
<!-- Ajoute ta raison avec tes mots si tu en as une autre -->

---

## 2026-12-22 — Mise en place

**Objectif** : comprendre la consigne, choisir la direction artistique, créer la structure du projet.

**Demandes à l'assistant** :
- Explication simple de la consigne de l'examen.
- Avis sur la direction artistique (planche d'enquête : photos d'archives, fil rouge, punaises, fond sombre).
- Création de la structure : index.html (3 vues), app.js (navigation entre les vues + lecture de `?vue=`), partiels Sass en BEM, .gitignore.

**Ce qui a marché / échoué** :
- Navigation entre les 3 vues avec le menu du bas, et ouverture directe d'une vue avec `?vue=carnet` : à vérifier sur http://localhost/maeli/un-par-jour/ <!-- confirme avec tes mots après ton test -->
- Marché : la compilation Sass (`npm run sass`), qui génère `css/style.css`.
- Vérifié avant le premier commit : aucun secret dans les fichiers. `api/identifiants.php` et `secret.txt` sont dans `.gitignore`.

**Corrections / ce que j'ai refusé** :
- Le message `@import` déprécié de Sass est masqué (`--silence-deprecation=import`), parce que la consigne demande des partiels avec `@import`.
<!-- À compléter avec tes mots si tu as refusé ou modifié une proposition -->

---

## 2026-12-22 — Étape 2 : l'article du jour

**Objectif** : lire la liste sur opensheet (avec repli sur `localStorage`), calculer le titre du jour, appeler Wikipédia et afficher la fiche en gérant tous les cas d'erreur.

**Demandes à l'assistant** :
- Premier commit de l'étape 1.
- Code de l'étape 2 dans `js/app.js` : `chargerListe`, `numeroDuJour`, `titreDuJour`, `chargerArticle`, `afficherFiche`, `demarrerJour`.
- Partiels Sass `_message.scss` et `_fiche.scss` (blocs BEM `message` et `fiche`, photo en polaroïd).

**Ce qui a marché / échoué** :
- Testé à la main avant de coder : la liste compte 85 titres. « De Stijl », « Cobra (mouvement) », « Sécession viennoise » et « Post Art déco » sont bien trouvés avec `encodeURIComponent`. Un titre inexistant renvoie bien un 404.
- Calcul du jour testé sur plusieurs dates : le 9/12/2026 donne Bauhaus (jour 0), le 22/12/2026 donne Fauvisme (jour 13), le 4/03/2027 revient à Bauhaus (jour 85, la liste recommence). Le passage à l'heure d'été ne décale rien.
- Piège évité : `Date.UTC(2026, 11, 9)`, parce qu'en JavaScript les mois commencent à 0 (11 = décembre).
- Le titre affiché vient de `title` et pas de `displaytitle`, qui contient du HTML.

**Tests à faire dans le navigateur** (cocher) :
- [ ] La fiche du jour s'affiche (titre, description, texte, image, source).
- [ ] Hors ligne (DevTools > Network > Offline) après une première visite : message « Pas de connexion… », la liste vient de `localStorage`.
- [ ] Hors ligne, avec `localStorage` vidé : message « Impossible de lire la liste… ».
- [ ] Faux titre (changer `titreDuJour` le temps du test) : message 404 en français.

**Corrections / ce que j'ai refusé** :
<!-- À compléter avec tes mots -->

---

## 2026-12-22 — Étape 3 : le backend du carnet

**Objectif** : une API PHP + MySQL qui lit le carnet pour tout le monde et n'écrit qu'avec la clé.

**Demandes à l'assistant** :
- Relecture de la consigne complète. J'ai choisi que l'assistant code une étape à la fois, avec des explications, et que je teste et commite chaque étape avant la suivante.
- `base/carnet.sql` : la table `carnet` (id, titre, note de 500 caractères max, date_creation automatique).
- `api/identifiants.exemple.php` : modèle sans secret, dans Git. `api/identifiants.php` : vrai fichier local, ignoré par Git (vérifié avec `git check-ignore`).
- `api/carnet.php` : GET = lecture publique, POST = ajout avec l'en-tête `X-Cle`, autre méthode = 405.

**Ce qui a marché / échoué** :
- Testé avec `curl` (MySQL éteint) : PUT → 405 ; sans clé ou mauvaise clé → 401 ; corps qui n'est pas du JSON → 400 ; note vide (ou faite d'espaces) → 422 ; titre manquant → 422 ; 501 caractères → 422 ; 500 caractères acceptés. Base éteinte → 500 avec un message neutre, sans détail SQL ni chemin.
- Échec de mon test (pas du code) : les « é » tapés dans la commande `curl` de Git Bash arrivaient mal encodés, donc 400. Corrigé en envoyant le corps depuis un fichier UTF-8.
- Ajouté : si `identifiants.php` manque sur le serveur, la réponse est quand même du JSON (500), pas une page d'erreur PHP.
- [x] Testé avec MySQL allumé : après 4 refus (sans clé, mauvaise clé, pas JSON, 501 caractères), la table compte toujours 0 ligne. Deux ajouts valides → 201, avec les accents, apostrophes et guillemets « » intacts. La lecture GET → 200, les plus récents d'abord.
- [x] Tentative d'injection SQL (titre `x'); DROP TABLE carnet; --`) : enregistrée comme simple texte, la table existe toujours. La requête préparée fonctionne.
- Lignes de test supprimées ensuite (`TRUNCATE`).

**Points que je dois savoir expliquer** :
- Requête préparée : les `?` sont des places réservées, les données sont envoyées à part et ne sont jamais collées dans le SQL.
- `hash_equals` compare la clé en temps constant.
- `mb_strlen` compte les caractères (`strlen` compterait les octets, « é » = 2).
- `display_errors = 0` et le `catch` final : aucun message de base de données en ligne.

**Corrections / ce que j'ai refusé** :
<!-- À compléter avec tes mots -->

---

## 2026-12-22 — Étape 4 : garder et lire le carnet

**Objectif** : un champ de note obligatoire et un bouton « Garder » sous la fiche, puis l'écran Carnet qui lit les notes sur le backend.

**Demandes à l'assistant** :
- `index.html` : formulaire `garder` (textarea `maxlength="500"`, compteur, bouton) sous la fiche ; liste `carnet` dans la vue Carnet.
- `js/app.js` : envoi `POST` avec l'en-tête `X-Cle` (la clé est lue dans `localStorage`, case `cle-carnet`) ; `chargerCarnet()` et `afficherCarnet()` ; relecture du carnet à chaque ouverture de l'écran.
- Partiels Sass `_garder.scss` et `_carnet.scss` (fiches punaisées, une sur deux penchée).

**Ce qui a marché / échoué** :
- Testé dans Chrome sans fenêtre (piloté par un script) : fiche affichée (Fauvisme), note vide refusée, sans clé → message « Aucune clé enregistrée… », mauvaise clé → « Clé refusée… », et 0 ligne créée après ces refus. Avec la bonne clé, la fiche est gardée, le carnet l'affiche en premier avec sa date (« 22 décembre 2026 »), et les guillemets, l'apostrophe et le retour à la ligne de la note sont conservés. `?vue=carnet` ouvre directement le carnet. Aucune erreur JavaScript.
- Problème évité : le bloc de démarrage (lecture de `?vue=`) était en haut du fichier. Avec `?vue=carnet`, il aurait appelé `chargerCarnet()` avant la création des constantes de l'étape 4, et JavaScript lance une erreur dans ce cas. Je l'ai déplacé tout en bas du fichier.
- Piège CSS : `.garder` a `display: flex`, ce qui annule l'attribut `hidden`. Ajouté : `&[hidden] { display: none; }`.
- Le bouton est désactivé pendant l'envoi : un double clic ne crée pas deux fiches.
- Pour l'instant, la clé se met à la main (étape 5 = écran Réglages).

**Corrections / ce que j'ai refusé** :
<!-- À compléter avec tes mots -->

---

## 2026-12-22 — Étape 5 : les réglages (la clé)

**Objectif** : taper la clé une seule fois, la garder dans le navigateur, sans jamais la réafficher ni l'écrire dans le code.

**Demandes à l'assistant** :
- `index.html` : vue Réglages avec un champ `type="password"` (`autocomplete="off"`), un bouton « Enregistrer la clé » et un bouton « Effacer la clé de cet appareil ».
- `js/app.js` : `afficherEtatCle()` dit seulement **si** une clé existe ; enregistrement dans `localStorage` (case `cle-carnet`), puis le champ est vidé ; bouton Effacer.
- Partiel Sass `_reglages.scss`.

**Pourquoi la clé n'est pas dans le code** : une page web envoie tout son HTML et son JS au visiteur (Ctrl+U les montre). Une clé écrite dans `app.js` serait publique. Elle reste donc dans le `localStorage` du navigateur, et le serveur la vérifie avec `hash_equals`.

**Ce qui a marché / échoué** :
- Échec de ma part : j'ai tapé dans la console la clé d'exemple (`LA_CLÉ_DE_api/identifiants.php`) au lieu de la vraie. Résultat : « Clé refusée », rien n'a été gardé. Le refus fonctionne bien.
- Testé dans Chrome sans fenêtre : `?vue=reglages` ouvre Réglages ; un champ vide n'enregistre rien ; la clé est enregistrée sans les espaces autour, puis le champ est vidé ; **la clé n'apparaît nulle part dans le HTML de la page**, même après rechargement ; « Garder » marche avec cette clé ; après « Effacer », « Garder » est refusé et rien n'est créé. Aucune erreur JavaScript.
- Vérifié dans Git : la clé locale n'apparaît dans aucun commit (`git log -S`) ni dans aucun fichier du projet sauf `api/identifiants.php` (ignoré).

**Corrections / ce que j'ai refusé** :
<!-- À compléter avec tes mots -->

---

## 2026-12-22 — Étape 6 : installable (et ma fonction perso : les raccourcis)

**Objectif** : un manifeste valide avec les raccourcis « Article du jour » et « Mon carnet », une icône, et un service worker écrit à la main qui met l'app en cache.

**Demandes à l'assistant** :
- Une icône en SVG dans la direction artistique (fiche polaroïd punaisée, fil rouge, formes de tableau abstrait), convertie en PNG de 192 et 512 px avec Chrome sans fenêtre.
- `manifest.json` : nom, `short_name`, icônes (dont une `maskable` : le dessin tient dans le cercle central, donc Android peut la découper en rond), couleurs, `display: standalone`, et la clé `shortcuts`.
- `sw.js` : installation (mise en cache des 8 fichiers de l'app), activation (suppression des anciens caches), `fetch` en « cache d'abord ».
- Enregistrement du service worker dans `app.js`, et liens `manifest` / `icon` dans `index.html`.

**Ma fonction perso, comment elle marche** :
- La clé `shortcuts` du manifeste liste deux raccourcis. Leur `url` (`./index.html?vue=jour` et `./index.html?vue=carnet`) ouvre l'app avec un paramètre `?vue=`.
- `app.js` lit `?vue=` au démarrage (depuis l'étape 1) et affiche le bon écran.
- Le service worker sert `index.html` même avec `?vue=carnet` (`ignoreSearch: true`) : les raccourcis marchent aussi hors ligne.
- Visible avec un appui long sur l'icône (Android) ou un clic droit (Chrome sur ordinateur, app installée). Pas sur iPhone.

**Ce qui a marché / échoué** :
- Testé dans Chrome sans fenêtre : manifeste sans erreur ; Chrome dit l'app **installable** ; 2 raccourcis lus ; icônes 192 et 512 en `image/png` ; service worker actif ; 8 fichiers en cache ; CSS et JS servis par le service worker au rechargement ; **hors ligne, `?vue=carnet` ouvre l'app avec son style** (pas la page « Aucune connexion »). Aucune erreur JavaScript.
- Piège à retenir : avec « cache d'abord », une modification du CSS ou du JS n'apparaît pas au rechargement. Solution : changer `CACHE_APP` (v1 → v2) ou cocher « Update on reload » dans DevTools (noté dans CLAUDE.md).
- Pas encore fait (étape 7) : le carnet et l'article hors ligne (réseau d'abord avec copie de secours).

**Tests à faire par moi** :
- [ ] Chrome ordinateur : icône d'installation dans la barre d'adresse → installer → clic droit sur l'icône de l'app → « Article du jour » et « Mon carnet ».
- [ ] Android (après la mise en ligne, car il faut du https) : installer, appui long sur l'icône.

**Corrections / ce que j'ai refusé** :
<!-- À compléter avec tes mots -->

---

## 2026-12-22 — Étape 7 : hors ligne

**Objectif** : en mode avion, l'app s'ouvre, calcule le titre sur la dernière liste, affiche le carnet avec la date de ses données, et l'article du jour s'il a été ouvert ce jour-là (sinon un message).

**Demandes à l'assistant** :
- `sw.js` : trois caches et trois stratégies. L'app en **cache d'abord** (étape 6). Le carnet (`api/`) et le résumé Wikipédia en **réseau d'abord** : copie rangée à chaque réponse correcte, rendue quand le réseau échoue. Les images Wikipédia en **cache d'abord** (bonus 1).
- Pour l'article, le service worker ne garde que le **dernier résumé ouvert**. Le lendemain, le titre change : la copie ne correspond plus, et la page affiche un message.
- `app.js` : `afficherDateCarnet()` lit l'en-tête HTTP `Date` de la réponse du carnet. Hors ligne, la copie du cache garde son en-tête d'origine, donc la date affichée est celle des données. Messages hors ligne précis pour l'article et le carnet.
- Modificateur Sass `message--discret` pour la ligne de date.

**Ce qui a marché / échoué** :
- **Échec trouvé par les tests** : hors ligne, la liste ne venait pas de `localStorage`. Cause : opensheet envoie `Cache-Control: max-age=42`, donc le navigateur resservait sa propre copie pendant 42 s sans demander au réseau. Corrigé avec `fetch(URL_LISTE, { cache: 'no-store' })`. C'est aussi plus juste : la liste est vraiment lue à chaque ouverture.
- Testé dans Chrome sans fenêtre, réseau coupé **pour la page et pour le service worker** : l'app s'ouvre ; « Liste hors ligne, enregistrée le 22/12/2026 » ; l'article du jour (Fauvisme) et son image s'affichent ; le carnet s'affiche avec « Hors ligne : carnet tel qu'il était le 22 décembre 2026 à 16:56 ». Article jamais ouvert → « Hors ligne : le dossier du jour n'a pas encore été ouvert aujourd'hui… ». Carnet jamais ouvert → message. De retour en ligne, tout se recharge. Aucune erreur JavaScript.
- Les tests des étapes 4, 5 et 6 ont été relancés : toujours OK.
- `CACHE_APP` passé de `v1` à `v2` (les fichiers de l'app ont changé).

**Corrections / ce que j'ai refusé** :
<!-- À compléter avec tes mots -->

---

## 2026-12-22 — Étape 8 : vérification du CSS

- 10 partiels Sass, tous assemblés par `@import` dans `scss/style.scss` : `_variables`, `_base`, `_entete`, `_vue`, `_message`, `_fiche`, `_garder`, `_carnet`, `_reglages`, `_menu`.
- Toutes les classes du HTML et celles créées par le JS sont en BEM (`bloc`, `bloc__element`, `bloc__element--modificateur`).
- Aucun `innerHTML` dans le code (le mot n'apparaît que dans un commentaire qui dit de ne pas l'utiliser).

---

## 2026-12-22 — Étape 9 : préparation de la mise en ligne

**Fait par l'assistant** :
- Dossier `en-ligne/` (ajouté à `.gitignore` **avant** d'y créer des fichiers) avec `identifiants.php` pour le serveur, et une **nouvelle clé**, différente de la clé locale.
- `secret.txt` (ignoré par Git) : l'adresse de l'app (à compléter) et cette clé. C'est le fichier à remettre dans le devoir Teams.
- Section « Mettre en ligne » dans CLAUDE.md : quels fichiers envoyer par FTP, lesquels ne pas envoyer.

**À faire par moi** (il faut mes accès) :
- [ ] Remplir le nom, l'utilisateur et le mot de passe de la base de l'espace dans `en-ligne/identifiants.php`.
- [ ] Importer `base/carnet.sql` dans le phpMyAdmin de l'espace.
- [ ] Envoyer les fichiers par FTP dans `oeuvre/`.
- [ ] Tester en ligne : lecture `api/carnet.php`, écriture sans clé refusée (401), écriture avec la clé de `secret.txt`, installation sur Android et raccourcis (appui long).
- [ ] Compléter les adresses dans REMISE.md, CLAUDE.md et `secret.txt`.
