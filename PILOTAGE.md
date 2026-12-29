# Pilotage — Un mouvement par jour

Journal du projet : une entrée datée par séance de travail.

## Choix du backend

**PHP + MySQL** (séances 10, 16 et 17).

Pourquoi :
- C'est le backend vu le plus souvent en cours : je peux expliquer chaque ligne.
- L'API est sur le même serveur que l'app (`api/` à côté de `index.html`) : pas de problème de CORS, et pas de service externe qui peut se mettre en pause (Supabase gratuit s'arrête après 7 jours sans activité) ou compter les appels (Airtable).
- Je choisis moi-même les codes de réponse (201, 400, 401, 405, 422) et le format `{ "data": ... }` / `{ "erreur": ... }`.

---

## 2026-12-22 — Mise en place

**Objectif** : comprendre la consigne, choisir la direction artistique, créer la structure du projet.

**Demandes à l'assistant** :
- Explication simple de la consigne de l'examen.
- Avis sur la direction artistique (planche d'enquête : photos d'archives, fil rouge, punaises, fond sombre).
- Création de la structure : index.html (3 vues), app.js (navigation entre les vues + lecture de `?vue=`), partiels Sass en BEM, .gitignore.

**Ce qui a marché / échoué** :
- Navigation entre les 3 vues avec le menu du bas, et ouverture directe d'une vue avec `?vue=carnet` : vérifié sur http://localhost/maeli/un-par-jour/ (tests automatiques dans Chrome : les 3 vues, `?vue=jour`, `?vue=carnet`, `?vue=reglages`).
- Marché : la compilation Sass (`npm run sass`), qui génère `css/style.css`.
- Vérifié avant le premier commit : aucun secret dans les fichiers. `api/identifiants.php` et `secret.txt` sont dans `.gitignore`.

**Corrections / ce que j'ai refusé** :
- Le message `@import` déprécié de Sass est masqué (`--silence-deprecation=import`), parce que la consigne demande des partiels avec `@import`.
- La consigne contient une note aux assistants IA (accompagner plutôt que donner la solution). J'ai choisi de travailler **une étape à la fois**, avec des explications pour chaque fichier.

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
- [x] La fiche du jour s'affiche (titre, description, texte, image, source).
- [x] Hors ligne (DevTools > Network > Offline) après une première visite : message « Pas de connexion… », la liste vient de `localStorage`.
- [x] Hors ligne, avec `localStorage` vidé : message « Impossible de lire la liste… ».
- [x] Faux titre (changer `titreDuJour` le temps du test) : message 404 en français.

**Corrections / ce que j'ai refusé** :
- Aucune correction demandée à cette étape.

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
- Aucune correction demandée à cette étape.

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
- **Mon erreur** : pour tester, j'ai collé dans la console `localStorage.setItem('cle-carnet', 'LA_CLÉ_DE_api/identifiants.php')`, c'est-à-dire le texte d'exemple et pas la vraie clé. Le carnet refusait donc l'écriture (401). Corrigé en mettant la vraie clé de `api/identifiants.php` ; ensuite la clé se tape dans Réglages (étape 5).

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
- **Mon erreur** : j'ai écrit « c'est commit » alors que les étapes 3 et 5 n'étaient pas encore commitées (vérifié avec `git log`). Les commits ont été faits ensuite.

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
- [x] Chrome ordinateur : icône d'installation dans la barre d'adresse → installer → clic droit sur l'icône de l'app → « Article du jour » et « Mon carnet ».
- [x] Android (après la mise en ligne, car il faut du https) : installer, appui long sur l'icône.

**Corrections / ce que j'ai refusé** :
- J'ai demandé une icône dessinée en SVG (polaroïd punaisé avec le fil rouge) plutôt qu'une image toute faite.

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
- Aucune correction demandée à cette étape.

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
- [x] Remplir le nom, l'utilisateur et le mot de passe de la base de l'espace dans `en-ligne/identifiants.php`.
- [x] Importer `base/carnet.sql` dans le phpMyAdmin de l'espace.
- [x] Envoyer les fichiers par FTP dans `oeuvre/`.
- [x] Tester en ligne : lecture `api/carnet.php`, écriture sans clé refusée (401), écriture avec la clé de `secret.txt`, installation sur Android et raccourcis (appui long).
- [x] Compléter les adresses dans REMISE.md, CLAUDE.md et `secret.txt`.

---

## 2026-12-22 — Bonus et direction artistique

**Objectif** : faire les trois bonus, mettre en scène l'article et le carnet comme mes deux images de référence, et rendre le menu plus discret.

**Mes images de référence** :
- Article du jour → **un bureau en bois** : polaroïds, vieille carte, loupe, fil rouge et punaises argentées.
- Carnet → **une pièce sombre** : documents et photos d'archives sépia reliés à un centre par des fils dorés, poussière dorée.

**Demandes à l'assistant** :
- Bonus 2 et 3 dans `api/carnet.php` : `PUT ?id=` (modifier la note) et `DELETE ?id=` (retirer). Les vérifications communes sont regroupées dans `verifierCle()`, `lireCorpsJson()`, `lireNote()` et `lireId()`.
- Nouvelle colonne `image` (facultative) dans la table : le carnet affiche la photo de l'article gardé. Le PHP n'accepte qu'une adresse `https` de `wikimedia.org`. Ma base locale a été mise à jour avec un `ALTER TABLE` (noté dans `base/carnet.sql`).
- `app.js` : la fiche devient un polaroïd et une feuille de dossier ; sans image, le polaroïd est noir avec « Aucune photo d'archive » (pas de trou). Boutons Modifier et Retirer sur chaque fiche du carnet. `tendreFils()` mesure la position des punaises et dessine les fils en SVG (`createElementNS`, jamais `innerHTML`).
- Sass : `_fils.scss` (nouveau), `_fiche`, `_garder` (bloc-notes à spirale), `_carnet`, `_vue` (bois, pièce sombre), `_menu` (pilule flottante avec icônes SVG). Tout est dessiné en CSS et SVG : aucune image à télécharger, donc ça marche hors ligne.

**Ce qui a marché / échoué** :
- Vérifié sur des captures (téléphone 390 px et ordinateur 1280 px). **Premier essai raté** : sur téléphone, le fil rouge descendait tout droit par-dessus le texte du dossier, et dans le carnet les fils dorés barraient les notes. **Corrigé** : les punaises du dossier et de la note sont dans le coin droit (le fil longe le bord), et les fils du carnet passent derrière les fiches, avec un 2e SVG pour les punaises devant. Le bouton « Retirer » dépassait des fiches étroites : `flex-wrap`.
- API testée avec `curl` : PUT et DELETE sans clé ou avec une mauvaise clé → 401 ; id manquant, `abc` ou `1 OR 1=1` → 422 ; note vide ou trop longue → 422 ; id inexistant → 404 ; PATCH → 405. Après chaque refus, la base est inchangée. Image d'un autre site, en `http` ou `wikimedia.org.evil.com` → 422.
- Testé dans Chrome : Modifier (sans clé, mauvaise clé, note vide, Annuler, bonne clé) et Retirer (Annuler la confirmation, mauvaise clé, bonne clé) ; cas sans image, texte vide, homonymie ; un titre contenant du HTML s'affiche comme du texte. **17 tests OK.** Les tests des étapes 4 à 7 relancés : **tous OK**, aucune erreur JavaScript.
- `CACHE_APP` passé à `v4`.

**Corrections / ce que j'ai refusé** :
- J'ai donné deux photos de référence (une pièce sombre avec des documents et des fils dorés ; un bureau en bois avec des polaroïds, un fil rouge et une loupe) : l'article devait ressembler à la 2e, le carnet à la 1re.
- Le premier menu était **trop voyant** : j'ai demandé un menu plus discret, avec des icônes.

---

## 2026-12-22 — Plein écran, zoom animé, bouton « Installer »

**Objectif** : le carnet et l'article du jour en plein écran, sans différence de couleur sur les côtés ni derrière le titre ; l'article du jour comme un **zoom sur le tableau d'enquête**, avec une animation ; un bouton pour installer l'app ; savoir où voir ma fonction perso.

**Demandes à l'assistant** :
- `_vue.scss` : toutes les vues ont le même fond (la pièce sombre), sur toute la largeur. Le contenu reste centré grâce à `padding: … max(1rem, calc((100% - 50rem) / 2))`. La vue du jour (`vue--gros-plan`, ex-`vue--bureau`) a la même pièce vue de près : poussière plus grosse et floue, comme hors de la zone nette d'une photo.
- `_entete.scss` : l'en-tête est posé par-dessus la vue (`position: absolute`), sans fond.
- Animations dans `afficherVue()` : `vue--zoom-avant` vers « Du jour » (on s'approche du tableau : la vue grandit depuis ×0,55, floue → nette), `vue--zoom-arriere` vers le Carnet (on recule : elle arrive de ×1,6), fondu pour Réglages. Aucune animation si le système demande moins de mouvements (`prefers-reduced-motion`).
- `tendreFils()` reste juste pendant le zoom : les positions mesurées à l'écran sont divisées par l'échelle actuelle (`largeur à l'écran / offsetWidth`).
- Bouton « Installer » dans l'en-tête : affiché seulement quand Chrome envoie `beforeinstallprompt`. Au clic, `prompt()` ouvre la fenêtre d'installation. Dans Réglages : comment installer sans le bouton (menu Chrome, Android, iPhone) et **comment voir les raccourcis** (clic droit ou appui long sur l'icône installée).

**Ce qui a marché / échoué** :
- **Échec 1** : une bande plus sombre en bas de page. Elle venait de l'ancien `padding-bottom` du `body` (prévu pour l'ancien menu). Supprimé : la vue a sa propre marge en bas.
- **Échec 2** : pendant le recul vers le carnet, la page débordait sur le côté (406 px au lieu de 390 sur téléphone), parce que la vue commence agrandie ×1,6. `overflow-x: hidden` sur `body` ne suffisait pas sur téléphone. Corrigé avec `main { overflow: hidden; }`.
- Captures vérifiées (téléphone et ordinateur, plus une capture au milieu de l'animation) : fond continu, fil rouge accroché aux punaises pendant le zoom.
- Bouton « Installer » : il apparaît tout seul dans Chrome (preuve que l'app est installable) ; le clic demande bien la fenêtre d'installation ; le bouton disparaît ensuite. Les deux URL des raccourcis ouvrent chacune le bon écran.
- Tous les tests relancés : étapes 4, 5, 6, 7 et bonus, **70 tests OK**, aucune erreur JavaScript. `CACHE_APP` en `v7`.

**Où voir ma fonction perso** : les raccourcis n'apparaissent pas DANS la page, mais sur l'**icône de l'app installée**. Il faut d'abord installer l'app, puis faire un clic droit sur son icône (barre des tâches ou menu Démarrer sur ordinateur) ou un appui long (Android).

**Corrections / ce que j'ai refusé** :
- Il y avait une **différence de couleur** entre le fond, les côtés et le titre : j'ai demandé que le carnet et l'article du jour prennent tout l'écran avec le même fond.
- J'ai demandé que « Du jour » soit un **zoom sur le tableau d'enquête**, avec une petite animation.
- Je ne trouvais ni le bouton pour installer l'app, ni ma fonction perso : un bouton « Installer » a été ajouté, et Réglages explique où voir les raccourcis.

---

## 2026-12-22 — Ouvrir un article du carnet (zoom et retour)

**Objectif** : dans le carnet, cliquer sur un article gardé pour l'ouvrir. On zoome sur la fiche, on lit l'article comme dans « Du jour », et au retour on dézoome pour revenir au carnet, au même endroit.

**Demandes à l'assistant** :
- `index.html` : une 4e vue, `#vue-article`. Elle contient un bouton « Retour au carnet », la fiche de l'article et un mémo (`aside.memo`) avec ma note et sa date.
- `app.js` : le titre de chaque fiche du carnet devient un bouton (`carnet__ouvrir`). En CSS, son `::after` couvre toute la fiche, donc on peut cliquer n'importe où ; Modifier et Retirer restent au-dessus (`z-index: 2`).
- Animation en deux temps :
  1. le carnet **plonge** vers la fiche cliquée (`vue--plonge`, `transform-origin` = centre de la fiche) ;
  2. l'article arrive en **zoom avant** depuis ce même point.
  Au retour, l'article **recule** (`vue--recul`), puis le carnet revient en **zoom arrière**, sans être rechargé, au même défilement.
- Le bouton « Retour » du téléphone ferme aussi l'article (`history.pushState` + `popstate`).
- La fiche est construite par la même fonction `afficherFiche()` que l'article du jour, avec la zone et la vue en paramètres. Contenu en `textContent`.
- Sass : `_memo.scss`, `_retour.scss`, et `_mixins.scss` (le papier à spirale, partagé entre le formulaire et le mémo).

**Ce qui a marché / échoué** :
- **Problème trouvé** : le service worker ne gardait que le dernier résumé Wikipédia. Ouvrir un article du carnet effaçait donc la copie de l'article du jour, qui n'était plus lisible hors ligne. **Corrigé** : le service worker garde les 30 derniers résumés. La règle « l'article du jour n'est montré hors ligne que s'il a été ouvert ce jour-là » est vérifiée par la page avec `localStorage` (`jour-ouvert`).
- Hors ligne, un article jamais ouvert sur l'appareil affiche un message, et ma note reste visible.
- Tests automatiques dans Chrome (15 OK) :
  - un clic au milieu de la fiche ouvre le bon article, avec la source, la licence et ma note ;
  - le bouton Carnet du menu reste allumé ;
  - Retour remet le carnet au même défilement ;
  - Modifier ne déclenche pas l'ouverture ;
  - le retour de l'historique ferme l'article ;
  - les 3 cas hors ligne passent.
- **Échecs du test lui-même (pas de l'app)** : le test lisait tous les articles avant de couper le réseau, donc « jamais ouvert » ne pouvait pas arriver. Le service worker relancé échappait aussi à la coupure du réseau. J'ai corrigé le test.
- Captures vérifiées : la plongée, l'article, le recul, puis le retour au carnet.
- Tests des étapes 4 à 7, des bonus et du bouton Installer relancés : **79 OK**. `CACHE_APP` en `v8`.
- Retouches : le polaroïd est remonté (`margin-top: -$espace`). Sur ordinateur, il dépasse un peu au-dessus de la feuille de texte ; sur téléphone, il est posé par-dessus le haut de la feuille (`z-index: 2`). Dans le menu, « Du jour » reste sur une ligne (`white-space: nowrap`). Le titre devient « Le mouvement artistique du jour » (et les descriptions des raccourcis du manifeste aussi). Tous les tests relancés : OK. `CACHE_APP` en `v10`.
- Titres : les titres jaunes en double (`vue__titre`) sont supprimés ; chaque vue garde un nom pour les lecteurs d'écran (`aria-label`). Le grand titre de l'en-tête change dans `afficherVue()` : « Le mouvement artistique du jour » sur Du jour, « Un mouvement artistique par jour » sur Carnet et Réglages. Sur téléphone, le titre passe sur 2 lignes : interligne serré (`line-height: 1.15`), lignes équilibrées (`text-wrap: balance`) et contenu descendu (`padding-top: 10rem`). Mesuré dans Chrome de 320 à 1280 px : au moins 36 px entre le titre et le contenu (44 px sur téléphone, avant : 20 px). Tous les tests relancés : OK. `CACHE_APP` en `v11`.

**Corrections / ce que j'ai refusé** :
- J'ai demandé que la **photo soit un peu plus haut que le texte**, d'abord sur ordinateur, puis aussi sur téléphone (la photo passe devant la feuille).
- Dans le menu, « Du jour » passait sur 2 lignes : je voulais qu'il reste **sur une ligne**.
- J'ai demandé de **préciser que c'est un mouvement artistique**, puis d'enlever le **double titre** jaune : le grand titre change selon l'écran.
- Sur téléphone, le titre sur 2 lignes avait un **interligne trop grand** et pas assez d'espace avec le texte en dessous : corrigé et mesuré.

---

## 2026-12-22 — Mise en ligne

**Objectif** : envoyer l'app sur mon espace et vérifier qu'elle marche en ligne.

**Ce que j'ai fait** :
- Dépôt GitHub créé : https://github.com/Maeli-Dong/un-par-jour (push de `main`). Vérifié sur GitHub : ni `api/identifiants.php`, ni `secret.txt`, ni `en-ligne/`.
- Envoi par FTP dans `oeuvre/` : `index.html`, `manifest.json`, `sw.js`, `css/`, `js/`, `icons/`, `api/carnet.php` et `en-ligne/identifiants.php` (dans `oeuvre/api/`). Base importée avec `base/carnet.sql`.
- Adresse officielle : https://oeuvre-maeli.techniques-graphiques.be/ (le même dossier `oeuvre/` répond aussi à https://maeli.techniques-graphiques.be/oeuvre/).

**Ce qui a marché / échoué** :
- Tous les fichiers de l'app répondent (200), avec le bon type. `api/identifiants.php` ne renvoie rien (0 octet) : le secret ne se voit pas. `secret.txt` et `scss/` ne sont pas sur le serveur.
- API en ligne testée avec `curl` : lecture → 200 en JSON ; POST et DELETE sans clé → 401 ; PATCH → 405 ; avec la clé en ligne : POST → 201, PUT → 200, DELETE → 200 (la ligne de test est supprimée).
- La page s'ouvre et affiche l'article du jour.
- **Échec** : les tests automatiques dans Chrome (headless) reçoivent l'erreur **429** pour le manifeste, le CSS, le JS et `sw.js`. La cause est le pare-feu de l'hébergeur, qui bloque les navigateurs automatiques (même requête : 429 en se présentant comme « HeadlessChrome », 200 comme un Chrome normal). Ce n'est pas un problème de l'app, mais le service worker et l'installation doivent donc être vérifiés **à la main dans mon navigateur**. Vérifié le 2026-12-23 sur https://oeuvre-maeli.techniques-graphiques.be/ :
  - [x] DevTools > Application : manifeste sans erreur, service worker actif
  - [x] Garder un article avec la clé en ligne (Réglages)
  - [x] Hors ligne (DevTools > Network > Offline) : l'app s'ouvre, le carnet affiche sa date
  - [x] Installer l'app, puis clic droit / appui long sur l'icône : « Article du jour » et « Mon carnet » ouvrent le bon écran (Android ou Chrome sur ordinateur)

**Corrections / ce que j'ai refusé** :
- Aucune correction demandée à cette étape.

---

## 2026-12-23 — Vérification de la remise

**Objectif** : relire la consigne point par point et vérifier que tout est prêt pour la remise.

**Demandes à l'assistant** :
- Comparer la consigne avec le projet, et compléter REMISE.md, CLAUDE.md et PILOTAGE.md.
- Rappel : la note aux assistants IA demande un accompagnement pas à pas. J'ai commencé ainsi (étapes 1 à 5), puis j'ai demandé à l'assistant de faire les étapes suivantes, les bonus et le décor. La consigne autorise l'IA à condition que je puisse **expliquer chaque ligne** : le code est commenté en français pour ça, et ce journal garde la trace de ce que l'assistant a écrit.

**Ce qui a marché / échoué** :
- **Corrigé** : l'adresse de l'app. J'avais noté https://maeli.techniques-graphiques.be/oeuvre/, mais la consigne demande la forme `https://oeuvre-<espace>.techniques-graphiques.be/`. https://oeuvre-maeli.techniques-graphiques.be/ répond (app et API) : elle est maintenant dans REMISE.md, CLAUDE.md et `secret.txt`.
- REMISE.md suit maintenant exactement les rubriques du modèle de la consigne. Les 3 liens répondent (application, dépôt, lecture du carnet).
- Secrets : aucune des clés ni le mot de passe de la base ne se trouve dans l'historique Git (`git log -p --all`) ; `api/identifiants.php`, `secret.txt` et `en-ligne/` n'ont jamais été commités. Le modèle `api/identifiants.exemple.php` n'a pas de mot de passe.
- **Reste un risque** : tous les commits précédents sont du 22 décembre, alors que la consigne veut des commits à des dates différentes. Ce commit-ci est du 23 ; les prochaines vérifications seront commitées d'autres jours.

**Corrections / ce que j'ai refusé** :
- Aucune correction demandée à cette étape.

---

## 2026-12-27 — Comprendre l'app et la vérifier sur plusieurs jours

**Objectif** : comprendre comment fonctionne mon application, et vérifier sur plusieurs jours qu'elle marche correctement.

**Demandes à l'assistant** :
- Je lui ai demandé de m'expliquer comment fonctionne l'app et toutes les étapes qu'elle avait faites :
  - comment le site devient une app (PWA) : le manifeste, le service worker, le https ;
  - `sw.js` ligne par ligne ;
  - comment le mouvement du jour est choisi ;
  - comment fonctionne la base de données.
- Ce que j'ai compris :
  - **Le mouvement du jour ne vient pas de la base.** Il vient de la liste de la feuille Google (lue par opensheet) et d'un calcul sur la date : nombre de jours depuis le 9 décembre 2026, puis `% nombre de titres` pour recommencer au début de la liste après le dernier titre.
  - **La base MySQL ne contient que mon carnet** : les mouvements que j'ai gardés, avec ma note, la photo et la date. Le PHP écrit dedans seulement avec la clé (`X-Cle`), avec des requêtes préparées.
  - **Le service worker est un aiguilleur.** Il garde une copie de l'app à l'installation et supprime les anciennes versions à l'activation. Ensuite, il choisit pour chaque demande : « cache d'abord » pour l'app et les images, « réseau d'abord » pour le carnet et les résumés Wikipédia.

**Ce qui a marché / échoué** :
- J'ai vérifié sur plusieurs jours, sur l'app installée et sur le site web :
  - le mouvement change bien tous les jours ;
  - le carnet garde les mouvements que je choisis ;
  - on peut enregistrer plusieurs fois le même mouvement (chaque fois avec sa note et sa date).

**Corrections / ce que j'ai refusé** :
- Je veux une direction artistique plus riche, dans l'esprit du film *Enola Holmes* (voir l'entrée suivante).

---

## 2026-12-27 — Nouvelle direction artistique : un carnet victorien

**Objectif** : une direction artistique plus riche, dans l'esprit du film *Enola Holmes* : Londres en 1884, papiers peints à fleurs, couleurs vives, énigmes et collages. Je m'inspire de l'ambiance, sans reprendre les images, le logo ni le titre du film.

**Demandes à l'assistant** :
- **Palette** (`_variables.scss`) : crème, sarcelle (bleu-vert), moutarde, rose corail, vert sauge et encre bleu nuit. Les anciens noms de variables (`$laiton`, `$fil-rouge`…) pointent vers les nouvelles couleurs, pour ne pas tout renommer.
- **Fond des vues** (`_vue.scss`) : un papier peint victorien. Ce sont des rayures crème et des brins de fleurs dessinés en SVG directement dans le CSS (`url("data:image/svg+xml,…")`) : il n'y a rien à télécharger, donc ça marche hors ligne. Sur « Du jour », le motif est 2 fois plus grand, comme si on s'approchait du mur. Des gribouillis à l'encre (flèche, point d'interrogation, étoile) sont posés dans deux coins.
- **En-tête** : « Dossier n° … » sur un ruban (nouveau mixin `ruban`, avec `clip-path`), et le titre en italique avec un trait moutarde tracé à la main.
- **Fiche** :
  - la photo devient un portrait victorien sur carton, avec un liseré doré ;
  - le texte est sur une lettre en papier vergé, avec une fleur séchée dans le coin ;
  - sous les papiers, un vieux plan de quartier à l'encre bleu-vert.
- **Le titre en tuiles de lettres** : c'est une énigme qui se déchiffre. La nouvelle fonction `creerTitreEnTuiles()` (dans `app.js`) met chaque lettre dans une tuile (`textContent`, jamais `innerHTML`). Une fausse lettre au hasard (`data-faux`) la recouvre d'abord, puis s'efface, lettre après lettre (animation CSS, décalée par la variable `--i`). Le texte du titre ne change pas, et un lecteur d'écran lit le titre en entier (`aria-label`).
- **Carnet** :
  - des cartes de 4 couleurs pastel (`:nth-child`) ;
  - les photos en portraits encadrés ;
  - des fils bleu-vert ;
  - des punaises moutarde, roses et bleu-vert ;
  - une fleur au centre au lieu de l'étoile.
- **Bouton « Garder »** : un cachet de cire rose.
- **Menu** : une pilule crème, avec le bouton actif en rose.
- **Réglages** : le contenu est posé sur une feuille de papier (nouveau bloc `feuille`), lisible par-dessus le papier peint.
- **Icône de l'app** : redessinée dans la nouvelle palette (un portrait épinglé au papier peint bleu-vert), et PNG 192 et 512 px régénérés. Couleurs du manifeste mises à jour.
- `CACHE_APP` en `v12`.

**Ce qui a marché / échoué** :
- **Échec 1** : pour les captures, MySQL et Apache n'étaient pas démarrés dans XAMPP. La commande de nettoyage des tests (« supprimer tout sauf le n° 6 ») a été bloquée, et heureusement : elle aurait effacé les mouvements que j'ai gardés ces derniers jours. **Corrigé** : les captures ont été faites avec un petit serveur temporaire, sans PHP et sans rien écrire dans la base. Le carnet de la capture est rempli avec des cartes d'exemple affichées seulement dans la page.
- **Échec 2** : dans Réglages, le texte posé directement sur les fleurs du papier peint était difficile à lire. **Corrigé** : il est maintenant sur une feuille de papier.
- Vérifié sur des captures (téléphone et ordinateur) : les fils restent accrochés aux punaises. Le déchiffrage du titre marche : juste après l'apparition, la tuile montre une fausse lettre, et 2,5 s après, la vraie. Le titre garde exactement son texte. Aucune erreur JavaScript.
- À refaire quand XAMPP (Apache + MySQL) sera relancé : les tests automatiques complets, qui ont besoin du PHP et de la base.

**Corrections / ce que j'ai refusé** :
- **J'ai refusé ce style** après l'avoir vu : je suis revenue au tableau d'enquête sombre (version du dernier commit, restaurée avec `git checkout`). Rien de ce style n'a été gardé : ni le papier peint, ni les tuiles de lettres, ni l'icône. J'ai gardé seulement l'idée de changer la loupe, le carnet et le logo (entrée suivante).

---

## 2026-12-27 — Retour au tableau d'enquête : loupe réaliste, carnet en papier, nouveau logo

**Objectif** : revenir à la direction artistique d'avant (pièce sombre, fil rouge), et changer seulement trois choses :
- une loupe qui a l'air plus réelle ;
- un carnet qui ressemble à une vraie page de carnet en papier, où les mouvements gardés sont reliés entre eux par du fil, sans l'étoile ;
- un nouveau logo : un polaroïd sans forme dedans, avec une pince à dessin. J'ai donné 3 images d'inspiration : des polaroïds vides, une pince, du ruban adhésif.

**Demandes à l'assistant** :
- **Loupe** (`_fiche.scss`), dessinée en CSS sans image :
  - le verre est transparent, avec des reflets, et plus sombre sur le bord (l'épaisseur de la lentille) ; `backdrop-filter` éclaircit un peu ce qui est dessous ;
  - la monture en laiton est un anneau : un dégradé conique (`conic-gradient`, qui imite le métal poli), découpé par un masque (`mask`) pour que le centre reste transparent ;
  - le manche est en bois veiné, avec une bague en laiton ;
  - une ombre est portée sur le bureau.
- **Carnet** (`_carnet.scss`) :
  - la zone du carnet devient une page de carnet : lignes bleues, marge rouge, trous de reliure à gauche, taches de vieux papier, une 2e page dessous pour l'épaisseur, et « Mes mouvements gardés » écrit à la main en haut ;
  - les mouvements gardés sont des polaroïds blancs (avec photo) ou des fiches cartonnées avec une ligne rouge (sans photo), sur 2 colonnes sur téléphone.
- **Fil du carnet** (`tendreFils()` dans `app.js`) : l'étoile est supprimée (HTML, JavaScript et Sass). Le fil rouge relie maintenant chaque fiche à la suivante (1re → 2e → 3e…). Il passe derrière les fiches, et les punaises sont devant.
- **Logo** (`icons/icone.svg`, puis PNG 192 et 512 px régénérés) : deux polaroïds penchés, la fenêtre de la photo vide et sombre, une pince à dessin noire avec ses poignées en fil d'acier, et trois étincelles dorées. Le dessin reste dans le cercle central pour Android.
- `CACHE_APP` en `v12`.

**Ce qui a marché / échoué** :
- **Échec 1** : la 1re loupe ressemblait à un disque doré, parce que le dégradé de la monture passait aussi sous le verre. **Corrigé** : la monture est dessinée à part (`::before`) et découpée en anneau avec `mask`.
- **Échec 2** : avec les fiches sur 2 colonnes, le test « ouvrir un article du carnet » cliquait dans l'espace vide autour des boutons Modifier et Retirer, et l'article ne s'ouvrait pas. C'était un vrai petit défaut. **Corrigé** : la zone des boutons laisse passer le clic (`pointer-events: none`), seuls les boutons l'attrapent (`pointer-events: auto`).
- Tous les tests relancés : étapes 4 à 7, bonus, bouton Installer et article du carnet, **95 OK**, aucune erreur JavaScript. Après les tests, seules les lignes qu'ils avaient créées ont été supprimées. J'ai noté d'abord le plus grand `id` de ma base (6), puis supprimé ce qui était au-dessus : mon mouvement gardé n'a pas été touché.
- Captures vérifiées (téléphone et ordinateur) : la loupe, la page du carnet, le fil d'une fiche à l'autre et le logo.

**Corrections / ce que j'ai refusé** :
- J'ai refusé le style victorien (entrée précédente) et demandé de revenir en arrière.
- Pour le logo, je voulais un polaroïd **sans forme dedans**, mais je voulais garder la **pince**.
- J'ai ensuite **refusé la page de carnet en papier** : je voulais des cadres suspendus à des fils (entrée suivante).

---

## 2026-12-27 — Le carnet en cadres suspendus

**Objectif** : changer le carnet en suivant une image d'inspiration : des cadres blancs, épais, qui pendent chacun au bout d'un fil vertical, à des hauteurs différentes, sur un fond noir.

**Demandes à l'assistant** :
- **Sass** (`_carnet.scss`) :
  - la page en papier est supprimée : le carnet est directement dans la pièce sombre ;
  - chaque mouvement gardé est un cadre blanc avec une petite attache blanche au milieu du haut (`::before`). La photo est dans la fenêtre du cadre ; le titre, la date, la note et les boutons sont en dessous ;
  - les cadres pendent à des hauteurs différentes (`:nth-child` avec des `margin-top`), et certains sont un peu plus petits ;
  - chaque cadre se balance doucement autour de son attache (animation `balance`, `transform-origin: 50% 0`) : le point où le fil s'accroche ne bouge presque pas. Le cadre s'arrête au survol, pour être plus facile à cliquer, et ne bouge pas si le système demande moins d'animations.
- **JavaScript** (`app.js`) :
  - les cadres ne penchent plus (`--rotation` supprimée). Chacun reçoit une durée de balancement différente (`--duree`, calculée à partir de son numéro), pour qu'ils ne bougent pas tous ensemble ;
  - sans photo, le cadre a une fenêtre sombre et vide (`carnet__vide`), comme sur l'image d'inspiration ;
  - dans `tendreFils()`, le carnet dessine un fil vertical (`<line>`) du haut du carnet jusqu'à l'attache de chaque cadre, et plus de punaise. Les fils passent derrière les cadres.
- **Fils** (`_fils.scss`) : nouveau modificateur `fils--suspension`, avec des fils fins et clairs.
- `CACHE_APP` en `v13`.

**Ce qui a marché / échoué** :
- Captures vérifiées (téléphone et ordinateur) : chaque cadre pend à son fil. Sur téléphone, les fils de la 2e rangée passent derrière les cadres du dessus, comme sur l'image d'inspiration.
- Le test des bonus comptait encore 2 dessins de fils et des punaises dans le carnet : je l'ai adapté (1 dessin, 1 fil par cadre).
- Tous les tests relancés : **95 OK**, aucune erreur JavaScript. Après les tests, seules les lignes qu'ils avaient créées ont été supprimées (`id` au-dessus de 6).

**Corrections / ce que j'ai refusé** :
- J'ai refusé la page de carnet en papier de l'entrée précédente, et j'ai donné une image d'inspiration pour montrer ce que je voulais.

## 2026-12-27 — La photo dans chaque cadre, et des fils qui tombent du haut

**Objectif** : mettre une photo dans chaque cadre du carnet (même pour les vieux mouvements gardés) et faire tomber chaque fil du haut de la page.

**Demandes à l'assistant** :
- J'ai remarqué que le Fauvisme gardé dans mon carnet avait une fenêtre vide. La raison : je l'avais gardé avant que la colonne `image` existe dans la table, donc la base ne connaît pas sa photo (`image` vaut `NULL`).
- **JavaScript** (`app.js`) :
  - `mettreLaPhoto()` : crée une `<img>`, et remplace la fenêtre vide par la photo seulement quand elle est chargée (sinon le cadre garde sa fenêtre sombre). Puis les fils sont redessinés, car la hauteur du cadre a changé ;
  - `chercherLaPhoto()` : pour un mouvement gardé sans photo, la page lit son résumé Wikipédia (une seule lecture par cadre, pas de boucle sur la liste des titres) et prend sa vignette (`thumbnail`). Si Wikipédia ne répond pas, le cadre reste vide, sans erreur ;
  - dans `tendreFils()`, chaque fil part maintenant du haut de la vue (`hautDeLaVue`), donc du haut de l'écran, et descend jusqu'à l'attache du cadre.
- `CACHE_APP` en `v14`.

**Ce qui a marché / échoué** :
- Vérifié dans mon vrai carnet : le Fauvisme a sa photo, et le fil sort du haut de l'écran.
- Un test a échoué : « article jamais ouvert, hors ligne ». Ce n'était pas un défaut de l'app : en lisant le résumé pour trouver la photo, le carnet l'avait mis en cache, donc l'article était lisible hors ligne. J'ai adapté le test (le mouvement de test est gardé avec une photo, pour que le carnet ne lise pas son résumé).
- Tous les tests relancés : **95 OK**, aucune erreur JavaScript. Seules les lignes créées par les tests ont été supprimées.

**Corrections / ce que j'ai refusé** :
- Les fils partaient du haut du carnet : j'ai demandé qu'ils sortent du haut de la page.

## 2026-12-27 — Titre lisible au-dessus des fils, cadres à la largeur du titre

**Objectif** : que le fil du carnet se voie moins derrière le grand titre, et qu'aucun titre ne dépasse de son cadre.

**Demandes à l'assistant** :
- **En-tête** (`_entete.scss`) : une petite ombre floue, en ovale, derrière le titre (`::before` avec un dégradé radial sombre, placé derrière le texte grâce à `z-index: -1` et `isolation: isolate`), et une ombre douce autour des lettres (`text-shadow`).
- **Carnet** (`_carnet.scss`) :
  - les cadres sont rangés avec `flex-wrap` au lieu d'une grille. Chacun a une largeur normale (`--largeur` : 9 rem sur téléphone, 10,5 rem sur ordinateur) ;
  - `min-width: min-content` : un cadre n'est jamais plus étroit que le mot le plus long de son titre. Par exemple, le cadre de « Postimpressionnisme » s'élargit et peut être seul sur sa rangée ;
  - `contain: inline-size` sur la note, les boutons et le champ : eux ne font pas élargir le cadre, seul le titre compte.
- `CACHE_APP` en `v15`.

**Ce qui a marché / échoué** :
- Mesure avec les 85 titres de la liste, sur 2 téléphones (360 et 390 px de large) et sur ordinateur : aucun titre ne dépasse plus de son cadre.
- Une première mesure montrait encore l'ancien carnet : le navigateur de test gardait une vieille version en cache. Avec un profil neuf, tout était à jour.
- Les fils restent accrochés aux attaches. Tous les tests relancés : **95 OK**. Seules les lignes créées par les tests ont été supprimées.

## 2026-12-27 — Ce que j'ai compris

Après chaque étape, j'ai demandé à l'IA de m'expliquer le code (le service worker ligne par ligne, la base de données, le calcul du mouvement du jour). Je l'ai relu et vérifié moi-même, sur l'app et sur le site, pendant plusieurs jours.
