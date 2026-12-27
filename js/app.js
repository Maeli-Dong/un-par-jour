// =========================================================
// Un mouvement par jour — app.js
// Étape 1 : passer d'un écran à l'autre (Du jour / Carnet / Réglages)
// Étape 2 : lire la liste, calculer le titre du jour, afficher la fiche
// Étape 4 : garder une note et lire le carnet
// Étape 5 : enregistrer la clé dans Réglages
// Étape 6 : enregistrer le service worker (sw.js)
// Étape 7 : hors ligne (date des données du carnet, messages)
// Bonus : modifier une note, retirer un article ; décor (fils et punaises)
// Plein écran : zoom animé entre les vues ; bouton « Installer »
// =========================================================

// Toutes les sections qui sont des "vues" (écrans)
const vues = document.querySelectorAll('.vue');
// Tous les boutons du menu du bas
const boutons = document.querySelectorAll('.menu__bouton');
// Le grand titre de l'en-tête (son texte change selon la vue)
const titrePage = document.querySelector('.entete__titre');

// Affiche la vue demandée et cache les autres
// L'animation de chaque écran (classes définies dans _vue.scss) :
//   - Du jour : on ZOOME dans le tableau d'enquête (on s'approche d'une pièce)
//   - Carnet  : on RECULE pour voir tout le tableau
//   - Réglages : simple fondu
//   - Article du carnet : on zoome dans la fiche cliquée
const ANIMATIONS = { jour: 'vue--zoom-avant', carnet: 'vue--zoom-arriere', reglages: 'vue--fondu', article: 'vue--zoom-avant' };

// options (facultatif) :
//   origine   : point vers lequel on zoome, ex. '120px 300px' (sinon : le centre, voir _vue.scss)
//   recharger : false pour ne pas relire le carnet (retour depuis un article)
function afficherVue(nom, options) {
  options = options || {};
  vues.forEach(function (vue) {
    // hidden = true cache la section, false la montre
    vue.hidden = vue.dataset.vue !== nom;
    if (!vue.hidden) {
      // On relance l'animation : on retire la classe, on force le navigateur à
      // recalculer la page (lire offsetWidth suffit), puis on remet la classe.
      vue.classList.remove('vue--zoom-avant', 'vue--zoom-arriere', 'vue--fondu', 'vue--plonge', 'vue--recul');
      vue.style.transformOrigin = options.origine || '';
      void vue.offsetWidth;
      vue.classList.add(ANIMATIONS[nom]);
    }
  });
  // Le grand titre de l'en-tête change selon la vue :
  // « Le mouvement artistique du jour » sur Du jour, le nom de l'app ailleurs.
  titrePage.textContent = nom === 'jour' ? 'Le mouvement artistique du jour' : 'Un mouvement artistique par jour';
  // L'article du carnet fait partie du carnet : c'est le bouton Carnet qui reste allumé
  const boutonActif = nom === 'article' ? 'carnet' : nom;
  boutons.forEach(function (bouton) {
    // aria-current indique quel bouton est actif (utile pour le style)
    if (bouton.dataset.cible === boutonActif) {
      bouton.setAttribute('aria-current', 'page');
    } else {
      bouton.removeAttribute('aria-current');
    }
  });
  // Étape 4 : à chaque ouverture du Carnet, on relit le carnet sur le serveur
  if (nom === 'carnet' && options.recharger !== false) {
    chargerCarnet();
  }
  // Une vue cachée n'a pas de taille : on dessine son fil rouge quand elle s'affiche
  if (nom === 'jour') {
    tendreFils(vueJour);
  }
}

// Au clic sur un bouton du menu, on affiche sa vue
boutons.forEach(function (bouton) {
  bouton.addEventListener('click', function () {
    afficherVue(bouton.dataset.cible);
  });
});

// (Le démarrage, qui lit ?vue= dans l'adresse, est tout en bas du fichier.)


// =========================================================
// ÉTAPE 2 : l'article du jour
// =========================================================

// Adresse de la liste des titres (feuille Google lue par opensheet).
// On ne recopie JAMAIS la liste dans le code : on la lit à chaque ouverture.
const URL_LISTE = 'https://opensheet.elk.sh/1Sq59GOMNevGhye0TBewLwvP-P3LQoI5QBkAu-P_yBM0/mouvement';

// Début de l'adresse du résumé Wikipédia (on ajoute le titre encodé à la fin)
const URL_WIKI = 'https://fr.wikipedia.org/api/rest_v1/page/summary/';

// Nom de la "case" de localStorage où on range la dernière liste reçue
const CLE_LISTE = 'liste-titres';

// Case de localStorage : le jour où l'article du jour a été ouvert en ligne (étape 7)
const CLE_JOUR_OUVERT = 'jour-ouvert';

// Les deux zones de la vue "Du jour" (voir index.html)
const messageJour = document.getElementById('message-jour');
const ficheJour = document.getElementById('fiche-jour');


// ---------- Petits outils d'affichage ----------

// Affiche un texte dans la zone de message.
// estErreur = true ajoute la classe message--erreur (texte en rouge).
function afficherMessage(texte, estErreur) {
  messageJour.textContent = texte;           // textContent : le texte est inséré tel quel, sans HTML
  messageJour.classList.toggle('message--erreur', estErreur === true);
  messageJour.hidden = false;
}

// Cache la zone de message
function cacherMessage() {
  messageJour.hidden = true;
}

// Crée une balise, lui donne une classe et (si on veut) un texte.
// Exemple : creerElement('p', 'fiche__texte', 'Bonjour') donne <p class="fiche__texte">Bonjour</p>
function creerElement(balise, classe, texte) {
  const element = document.createElement(balise);
  element.className = classe;
  if (texte) {
    element.textContent = texte;             // jamais innerHTML : le contenu de Wikipédia n'est pas du code
  }
  return element;
}


// ---------- 1. La liste des titres ----------

// Lit la liste sur opensheet. Si ça échoue (hors ligne, serveur en panne),
// on reprend la dernière liste rangée dans localStorage.
// Renvoie un objet { titres: [...], horsLigne: true/false, date: '...' }
// ou null s'il n'y a aucune liste du tout.
async function chargerListe() {
  try {
    // cache: 'no-store' : on oblige le navigateur à redemander la liste au réseau.
    // Sans ça, opensheet autorise le navigateur à resservir sa copie pendant 42 s
    // (en-tête Cache-Control: max-age=42), même hors ligne.
    const reponse = await fetch(URL_LISTE, { cache: 'no-store' });
    // reponse.ok est faux si le serveur répond une erreur (404, 500...)
    if (!reponse.ok) {
      throw new Error('Liste indisponible');
    }
    const lignes = await reponse.json();     // [{ "titre": "Bauhaus" }, ...]

    // On garde seulement le texte des titres, sans espaces autour,
    // et on enlève les lignes vides de la feuille.
    const titres = lignes
      .map(function (ligne) { return String(ligne.titre || '').trim(); })
      .filter(function (titre) { return titre !== ''; });

    if (titres.length === 0) {
      throw new Error('Liste vide');
    }

    // On range la liste et la date du jour dans localStorage (repli pour plus tard)
    const sauvegarde = { titres: titres, date: new Date().toISOString() };
    localStorage.setItem(CLE_LISTE, JSON.stringify(sauvegarde));

    return { titres: titres, horsLigne: false, date: sauvegarde.date };
  } catch (erreur) {
    // Le réseau a échoué : on essaie la liste de secours
    const texte = localStorage.getItem(CLE_LISTE);
    if (texte === null) {
      return null;                           // jamais de liste reçue sur cet appareil
    }
    const sauvegarde = JSON.parse(texte);
    return { titres: sauvegarde.titres, horsLigne: true, date: sauvegarde.date };
  }
}


// ---------- 2. Le calcul du titre du jour ----------

// Numéro du jour : 0 le mercredi 9 décembre 2026, 1 le lendemain, etc.
// On compare des dates "à minuit UTC" construites avec l'année, le mois
// et le jour LOCAUX : comme ça, le passage à l'heure d'été ne décale rien,
// et le titre change bien à minuit chez l'utilisateur.
function numeroDuJour() {
  const maintenant = new Date();
  const aujourdhui = Date.UTC(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const jourZero = Date.UTC(2026, 11, 9);    // attention : les mois commencent à 0, donc 11 = décembre
  const unJour = 24 * 60 * 60 * 1000;        // un jour en millisecondes
  return Math.round((aujourdhui - jourZero) / unJour);
}

// Choisit le titre du jour dans la liste.
// Le modulo (%) fait recommencer au début après le dernier titre :
// avec 85 titres, le jour 85 redonne le titre 0.
// La 2e partie (+ longueur) % longueur évite un nombre négatif avant le 9 décembre.
function titreDuJour(titres, numero) {
  const longueur = titres.length;
  const position = ((numero % longueur) + longueur) % longueur;
  return titres[position];
}


// ---------- 3. L'appel à Wikipédia ----------

// Demande le résumé d'un article. Renvoie les données de Wikipédia,
// ou lance une erreur avec un message en français.
// messageHorsLigne (facultatif) : le texte à afficher s'il n'y a pas de réseau.
async function chargerArticle(titre, messageHorsLigne) {
  // encodeURIComponent transforme les accents, espaces, apostrophes et
  // parenthèses en code d'adresse (ex. "De Stijl" devient "De%20Stijl")
  const adresse = URL_WIKI + encodeURIComponent(titre);

  let reponse;
  try {
    reponse = await fetch(adresse);
  } catch (erreur) {
    // fetch n'échoue de cette façon que s'il n'y a pas de réseau du tout.
    // (Étape 7 : si l'article a déjà été ouvert aujourd'hui, le service worker
    // renvoie sa copie et on n'arrive pas ici.)
    throw new Error(messageHorsLigne || 'Hors ligne : le dossier du jour n\'a pas encore été ouvert aujourd\'hui sur cet appareil. Reconnecte-toi pour le découvrir.');
  }

  if (reponse.status === 404) {
    throw new Error('Le dossier « ' + titre + ' » est introuvable sur Wikipédia (erreur 404).');
  }
  if (reponse.status === 429) {
    throw new Error('Wikipédia reçoit trop de demandes (erreur 429). Réessaie dans quelques minutes.');
  }
  if (!reponse.ok) {
    throw new Error('Wikipédia ne répond pas correctement (erreur ' + reponse.status + '). Réessaie plus tard.');
  }
  return reponse.json();
}


// ---------- 4. L'affichage de la fiche ----------

// Construit la fiche à partir des données de Wikipédia.
// Chaque champ peut manquer : on vérifie avant de l'afficher,
// pour ne jamais montrer "null", "undefined" ni un cadre vide.
// zone : où mettre la fiche ; vue : l'écran dont il faut retendre le fil.
// Par défaut : la vue Du jour. (Aussi utilisée pour un article du carnet.)
function afficherFiche(article, titreDemande, zone, vue) {
  zone = zone || ficheJour;
  vue = vue || vueJour;
  zone.replaceChildren();                    // vide la zone (au cas où)

  const fiche = creerElement('article', 'fiche');

  // Titre : celui de Wikipédia, sinon celui de la liste
  const titre = article.title || titreDemande;

  // Adresse de l'article complet. Si Wikipédia ne la donne pas, on la fabrique.
  let lien = 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(titre.replace(/ /g, '_'));
  if (article.content_urls && article.content_urls.desktop && article.content_urls.desktop.page) {
    lien = article.content_urls.desktop.page;
  }

  // --- Le polaroïd (la photo d'archive) ---
  const photo = creerElement('figure', 'fiche__photo');
  // data-punaise : point où le fil rouge s'accroche (voir tendreFils)
  const punaisePhoto = creerElement('span', 'fiche__punaise');
  punaisePhoto.dataset.punaise = '';
  photo.append(punaisePhoto);

  if (article.thumbnail && article.thumbnail.source) {
    const image = creerElement('img', 'fiche__image');
    image.src = article.thumbnail.source;
    image.alt = 'Illustration de l\'article « ' + titre + ' »';
    // Quand l'image arrive, la photo change de taille : on retend le fil
    image.addEventListener('load', function () { tendreFils(vue); });
    photo.append(image);
  } else {
    // Pas d'image : un polaroïd noir, "non développé", avec une explication (pas de trou)
    photo.classList.add('fiche__photo--vide');
    photo.append(creerElement('span', 'fiche__sans-image', 'Aucune photo d\'archive'));
  }
  // La légende écrite à la main sous la photo
  photo.append(creerElement('figcaption', 'fiche__legende', titre));
  fiche.append(photo);

  // --- La feuille du dossier ---
  const dossier = creerElement('div', 'fiche__dossier');
  // Punaise dans le coin droit : le fil longe le bord au lieu de barrer le texte
  const punaiseDossier = creerElement('span', 'fiche__punaise fiche__punaise--coin');
  punaiseDossier.dataset.punaise = '';
  dossier.append(punaiseDossier);
  dossier.append(creerElement('p', 'fiche__tampon', 'Pièce à conviction'));
  dossier.append(creerElement('h3', 'fiche__titre', titre));

  // Description courte (ex. "mouvement artistique d'avant-garde...") : seulement si elle existe
  if (article.description) {
    dossier.append(creerElement('p', 'fiche__description', article.description));
  }

  // Le texte du résumé, sans espaces autour
  const texte = (article.extract || '').trim();

  if (article.type === 'disambiguation') {
    // Page d'homonymie : le titre désigne plusieurs articles différents
    dossier.append(creerElement('p', 'fiche__texte fiche__texte--vide',
      'Ce titre correspond à plusieurs articles (page d\'homonymie). Ouvre Wikipédia pour choisir le bon.'));
  } else if (texte.length < 40) {
    // Texte vide ou presque (moins de 40 caractères) : on l'explique au lieu de laisser un trou
    dossier.append(creerElement('p', 'fiche__texte fiche__texte--vide',
      'Wikipédia ne propose pas encore de résumé pour ce mouvement. L\'article complet est disponible ci-dessous.'));
  } else {
    dossier.append(creerElement('p', 'fiche__texte', texte));
  }

  // Source obligatoire : le mot Wikipédia, le lien vers l'article et la licence
  const source = creerElement('p', 'fiche__source', 'Source : Wikipédia — ');

  const lienArticle = creerElement('a', 'fiche__lien', 'Lire l\'article');
  lienArticle.href = lien;
  lienArticle.target = '_blank';             // s'ouvre dans un nouvel onglet
  lienArticle.rel = 'noopener';              // sécurité : l'autre page ne peut pas contrôler la nôtre

  const lienLicence = creerElement('a', 'fiche__lien', 'CC BY-SA 4.0');
  lienLicence.href = 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr';
  lienLicence.target = '_blank';
  lienLicence.rel = 'noopener';

  // append accepte du texte simple : il est inséré comme texte, pas comme HTML
  source.append(lienArticle, ' — texte sous licence ', lienLicence);
  dossier.append(source);
  fiche.append(dossier);

  // La loupe posée sur le bureau (pur décor, dessinée en CSS ; aria-hidden : ignorée par les lecteurs d'écran)
  const loupe = creerElement('span', 'fiche__loupe');
  loupe.setAttribute('aria-hidden', 'true');
  fiche.append(loupe);

  zone.append(fiche);
}


// ---------- 5. Le démarrage de la vue "Du jour" ----------

async function demarrerJour() {
  afficherMessage('Ouverture du dossier…');

  const liste = await chargerListe();
  if (liste === null) {
    afficherMessage('Impossible de lire la liste des mouvements : pas de connexion, et aucune liste enregistrée sur cet appareil. Reconnecte-toi puis recharge la page.', true);
    return;
  }

  const numero = numeroDuJour();
  const titre = titreDuJour(liste.titres, numero);

  // Numéro du dossier dans l'en-tête (le jour 0 est le dossier n° 1)
  document.getElementById('numero-jour').textContent = numero + 1;

  // Étape 7 : hors ligne, l'article du jour ne s'affiche que s'il a été ouvert
  // EN LIGNE aujourd'hui sur cet appareil. On retient ce jour dans localStorage.
  // (Le service worker garde les derniers résumés ouverts, y compris ceux du carnet :
  // sans cette vérification, il pourrait rendre un résumé ouvert un autre jour.)
  const cleAujourdhui = new Date().toLocaleDateString('fr-BE');
  if (!navigator.onLine && localStorage.getItem(CLE_JOUR_OUVERT) !== cleAujourdhui) {
    afficherMessage('Hors ligne : le dossier du jour n\'a pas encore été ouvert aujourd\'hui sur cet appareil. Reconnecte-toi pour le découvrir.', true);
    return;
  }

  try {
    const article = await chargerArticle(titre);
    if (navigator.onLine) {
      localStorage.setItem(CLE_JOUR_OUVERT, cleAujourdhui);
    }
    afficherFiche(article, titre);
    // Étape 4 : on retient le titre (et l'image) à garder et on montre le formulaire sous la fiche
    titreAGarder = article.title || titre;
    imageAGarder = (article.thumbnail && article.thumbnail.source) || '';
    formGarder.hidden = false;
    // Le fil rouge relie la photo, le dossier et la note
    tendreFils(vueJour);
    if (liste.horsLigne) {
      // On prévient que la liste vient de l'appareil, avec sa date
      const date = new Date(liste.date).toLocaleDateString('fr-BE');
      afficherMessage('Liste hors ligne, enregistrée le ' + date + '.');
    } else {
      cacherMessage();
    }
  } catch (erreur) {
    // erreur.message contient un des messages en français écrits dans chargerArticle
    afficherMessage(erreur.message, true);
  }
}


// =========================================================
// ÉTAPE 4 : garder un article et lire le carnet
// =========================================================

// Adresse de l'API (chemin relatif : marche en local et en ligne)
const URL_CARNET = 'api/carnet.php';

// Nom de la case de localStorage où sera rangée la clé (écran Réglages, étape 5)
const CLE_SECRET = 'cle-carnet';

// Éléments de la page (voir index.html)
const formGarder = document.getElementById('form-garder');
const champNote = document.getElementById('champ-note');
const compteurNote = document.getElementById('compteur-note');
const boutonGarder = formGarder.querySelector('.garder__bouton');
const messageGarder = document.getElementById('message-garder');
const messageCarnet = document.getElementById('message-carnet');
const listeCarnet = document.getElementById('liste-carnet');

// Le titre et l'image de l'article affiché (remplis par demarrerJour quand la fiche est prête)
let titreAGarder = '';
let imageAGarder = '';

// Les deux vues décorées (le fil y est dessiné) et le tableau du carnet
const vueJour = document.getElementById('vue-jour');
const tableauCarnet = document.getElementById('carnet');


// ---------- Outils ----------

// Affiche un message dans une zone donnée (même principe que afficherMessage de l'étape 2)
function messageDans(zone, texte, estErreur) {
  zone.textContent = texte;
  zone.classList.toggle('message--erreur', estErreur === true);
  zone.hidden = false;
}

// Lit la réponse JSON de l'API. Si ce n'est pas du JSON (panne du serveur),
// on renvoie un objet vide au lieu de planter.
async function lireJson(reponse) {
  try {
    return await reponse.json();
  } catch (erreur) {
    return {};
  }
}

// Transforme "2026-12-22 16:14:08" (format MySQL) en "22 décembre 2026"
function dateLisible(dateMysql) {
  // On remplace l'espace par un T : "2026-12-22T16:14:08" est compris par tous les navigateurs
  const date = new Date(String(dateMysql).replace(' ', 'T'));
  if (isNaN(date)) {
    return '';                               // date illisible : on n'affiche rien plutôt que "Invalid Date"
  }
  return date.toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' });
}


// ---------- Le compteur de caractères ----------

// À chaque frappe, on affiche le nombre de caractères tapés
champNote.addEventListener('input', function () {
  compteurNote.textContent = champNote.value.length + ' / 500';
});


// ---------- Garder ----------

formGarder.addEventListener('submit', async function (evenement) {
  // Empêche le formulaire de recharger la page (comportement par défaut)
  evenement.preventDefault();

  const note = champNote.value.trim();
  const cle = localStorage.getItem(CLE_SECRET);

  // Vérifications avant d'envoyer (le serveur vérifie quand même tout)
  if (note === '') {
    messageDans(messageGarder, 'Écris une note avant de garder ce mouvement.', true);
    champNote.focus();
    return;
  }
  if (note.length > 500) {
    messageDans(messageGarder, 'La note est trop longue (500 caractères maximum).', true);
    return;
  }
  if (!cle) {
    messageDans(messageGarder, 'Aucune clé enregistrée : tape ta clé dans Réglages, puis réessaie. Rien n\'a été gardé.', true);
    return;
  }

  // On désactive le bouton pendant l'envoi : un double clic ne crée pas deux fiches
  boutonGarder.disabled = true;
  messageDans(messageGarder, 'Envoi en cours…');

  try {
    const reponse = await fetch(URL_CARNET, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',  // on envoie du JSON
        'X-Cle': cle                         // la clé, que le PHP compare avec la sienne
      },
      // L'image (adresse Wikimedia) sert aux photos d'archives du carnet ; elle peut être vide
      body: JSON.stringify({ titre: titreAGarder, note: note, image: imageAGarder })
    });
    const resultat = await lireJson(reponse);

    if (reponse.status === 201) {
      messageDans(messageGarder, '« ' + titreAGarder + ' » est épinglé dans ton carnet.');
      champNote.value = '';
      compteurNote.textContent = '0 / 500';
    } else if (reponse.status === 401 || reponse.status === 403) {
      messageDans(messageGarder, 'Clé refusée : vérifie ta clé dans Réglages. Rien n\'a été gardé.', true);
    } else {
      // 400, 422, 500... : on montre le message en français envoyé par le PHP s'il y en a un
      messageDans(messageGarder, resultat.erreur || 'Le carnet n\'a pas pu garder la note (erreur ' + reponse.status + ').', true);
    }
  } catch (erreur) {
    // fetch échoue : pas de réseau
    messageDans(messageGarder, 'Pas de connexion : la note n\'a pas été gardée. Réessaie une fois en ligne.', true);
  }

  boutonGarder.disabled = false;
});


// ---------- Lire le carnet ----------

// Lit le carnet sur le serveur et l'affiche dans la vue Carnet
async function chargerCarnet() {
  messageDans(messageCarnet, 'Ouverture du carnet…');

  try {
    const reponse = await fetch(URL_CARNET);
    const resultat = await lireJson(reponse);
    if (!reponse.ok || !Array.isArray(resultat.data)) {
      throw new Error('Réponse invalide');
    }
    afficherCarnet(resultat.data);
    afficherDateCarnet(reponse);
  } catch (erreur) {
    document.getElementById('date-carnet').hidden = true;
    if (navigator.onLine) {
      messageDans(messageCarnet, 'Impossible de lire le carnet pour le moment. Réessaie dans un instant.', true);
    } else {
      // Hors ligne et aucune copie gardée (le carnet n'a jamais été ouvert en ligne ici)
      messageDans(messageCarnet, 'Hors ligne : le carnet n\'a encore jamais été ouvert sur cet appareil. Reconnecte-toi pour le lire.', true);
    }
  }
}

// Étape 7 : affiche la date des données du carnet.
// Le serveur met l'heure de sa réponse dans l'en-tête "Date". Hors ligne,
// le service worker rend la copie gardée, AVEC son en-tête d'origine :
// on voit donc de quand datent les notes affichées.
function afficherDateCarnet(reponse) {
  const zone = document.getElementById('date-carnet');
  const date = new Date(reponse.headers.get('Date'));
  if (isNaN(date)) {
    zone.hidden = true;                      // pas d'en-tête Date : on n'affiche rien
    return;
  }
  const texte = date.toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' })
    + ' à ' + date.toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });
  // navigator.onLine est faux quand l'appareil n'a pas de réseau
  if (navigator.onLine) {
    messageDans(zone, 'Carnet lu le ' + texte + '.');
  } else {
    messageDans(zone, 'Hors ligne : carnet tel qu\'il était le ' + texte + '.');
  }
}

// Met une photo dans la fenêtre d'un cadre du carnet, à la place de la fenêtre vide.
// Si l'image n'arrive pas (hors ligne, adresse cassée), la fenêtre vide reste : pas de trou.
function mettreLaPhoto(vide, adresse) {
  const image = creerElement('img', 'carnet__image');
  image.alt = '';                          // décorative : le titre juste en dessous dit déjà de quoi il s'agit
  image.addEventListener('load', function () {
    vide.replaceWith(image);               // la photo remplace la fenêtre vide
    tendreFils(tableauCarnet);             // le cadre a peut-être changé de taille : on retend les fils
  });
  image.src = adresse;                     // le chargement commence ici
}

// Pour un article gardé SANS photo : on lit son résumé Wikipédia (une seule demande,
// seulement pour ce cadre-là) et on prend son image (thumbnail), s'il y en a une.
async function chercherLaPhoto(vide, titre) {
  try {
    const reponse = await fetch(URL_WIKI + encodeURIComponent(titre));
    if (!reponse.ok) {
      return;                              // article introuvable : la fenêtre reste vide
    }
    const resume = await reponse.json();
    if (resume.thumbnail && resume.thumbnail.source) {
      mettreLaPhoto(vide, resume.thumbnail.source);
    }
  } catch (erreur) {
    // Pas de réseau : la fenêtre reste vide, ce n'est pas grave
  }
}

// Construit une fiche par article gardé : photo (s'il y en a une), titre, date, note,
// et les boutons Modifier / Retirer (bonus).
function afficherCarnet(articles) {
  listeCarnet.replaceChildren();

  if (articles.length === 0) {
    tendreFils(tableauCarnet);               // retire les anciens fils
    messageDans(messageCarnet, 'Le carnet est vide : garde ton premier mouvement depuis l\'écran « Du jour ».');
    return;
  }
  messageCarnet.hidden = true;

  articles.forEach(function (article) {
    const fiche = creerElement('li', 'carnet__fiche');
    // Chaque cadre est suspendu à un fil et se balance doucement (animation dans _carnet.scss).
    // Pour qu'ils ne bougent pas tous ensemble, chacun a sa durée (entre 4 et 6,5 s),
    // calculée à partir de son numéro : toujours la même pour un même article.
    // setProperty donne une valeur à la variable CSS --duree.
    const duree = 4 + ((Number(article.id) * 37) % 6) * 0.5;
    fiche.style.setProperty('--duree', duree + 's');

    // Point d'accroche du fil : l'attache blanche, au milieu du haut du cadre
    const punaise = creerElement('span', 'carnet__punaise');
    punaise.dataset.punaise = '';
    fiche.append(punaise);

    // La fenêtre du cadre : d'abord sombre et vide (pas de trou pendant le chargement)
    const vide = creerElement('span', 'carnet__vide');
    vide.setAttribute('aria-hidden', 'true');
    fiche.append(vide);
    if (article.image) {
      // La photo enregistrée avec l'article prend la place de la fenêtre vide
      mettreLaPhoto(vide, article.image);
    } else {
      // Pas de photo enregistrée (article gardé avant l'ajout de la colonne image) :
      // on la demande à Wikipédia
      chercherLaPhoto(vide, article.titre);
    }

    // Le titre est un bouton qui ouvre l'article (zoom dans la fiche).
    // En CSS, sa zone cliquable s'étend à toute la fiche (carnet__ouvrir::after).
    const titre = creerElement('h3', 'carnet__titre');
    const ouvrir = creerElement('button', 'carnet__ouvrir', article.titre);
    ouvrir.type = 'button';
    ouvrir.addEventListener('click', function () {
      ouvrirArticleDuCarnet(fiche, article);
    });
    titre.append(ouvrir);
    fiche.append(titre);

    // <time> avec datetime : la date est aussi lisible par les machines
    const date = dateLisible(article.date);
    if (date) {
      const temps = creerElement('time', 'carnet__date', 'Gardé le ' + date);
      temps.dateTime = String(article.date).replace(' ', 'T');
      fiche.append(temps);
    }

    const note = creerElement('p', 'carnet__note', article.note);
    fiche.append(note);

    // Bonus : modifier la note et retirer l'article (avec la clé)
    const actions = creerElement('div', 'carnet__actions');
    const boutonModifier = creerElement('button', 'carnet__action');
    boutonModifier.type = 'button';
    boutonModifier.append(creerIcone('crayon'), ' Modifier');
    boutonModifier.addEventListener('click', function () {
      ouvrirModification(fiche, article);
    });
    const boutonRetirer = creerElement('button', 'carnet__action carnet__action--retirer');
    boutonRetirer.type = 'button';
    boutonRetirer.append(creerIcone('croix'), ' Retirer');
    boutonRetirer.addEventListener('click', function () {
      retirerArticle(fiche, article);
    });
    actions.append(boutonModifier, boutonRetirer);
    fiche.append(actions);

    // Zone de message propre à cette fiche (refus, erreur)
    const message = creerElement('p', 'message carnet__message');
    message.setAttribute('role', 'status');
    message.hidden = true;
    fiche.append(message);

    listeCarnet.append(fiche);
  });

  tendreFils(tableauCarnet);
}


// =========================================================
// BONUS : modifier une note, retirer un article (avec la clé)
// =========================================================

// Envoie une écriture (PUT ou DELETE) au carnet, avec la clé.
// Renvoie { statut, resultat }, ou lance une erreur s'il n'y a pas de réseau.
async function ecrireDansCarnet(methode, id, corps) {
  const options = {
    method: methode,
    headers: { 'X-Cle': localStorage.getItem(CLE_SECRET) || '' }
  };
  if (corps) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(corps);
  }
  // encodeURIComponent : l'id est un nombre, mais on encode par principe
  const reponse = await fetch(URL_CARNET + '?id=' + encodeURIComponent(id), options);
  return { statut: reponse.status, resultat: await lireJson(reponse) };
}

// Message clair selon la réponse du serveur (pour Modifier et Retirer)
function messageEcriture(zone, statut, resultat, action) {
  if (statut === 401 || statut === 403) {
    messageDans(zone, 'Clé refusée : vérifie ta clé dans Réglages. Rien n\'a été ' + action + '.', true);
  } else {
    messageDans(zone, resultat.erreur || 'Erreur ' + statut + ' : rien n\'a été ' + action + '.', true);
  }
}

// Remplace la note de la fiche par un champ de modification
function ouvrirModification(fiche, article) {
  const message = fiche.querySelector('.carnet__message');
  if (!localStorage.getItem(CLE_SECRET)) {
    messageDans(message, 'Aucune clé enregistrée : tape ta clé dans Réglages pour modifier une note.', true);
    return;
  }
  // Déjà en cours de modification : on ne crée pas un 2e formulaire
  if (fiche.querySelector('.carnet__edition')) {
    return;
  }
  const note = fiche.querySelector('.carnet__note');
  const actions = fiche.querySelector('.carnet__actions');

  const formulaire = creerElement('form', 'carnet__edition');
  const etiquette = creerElement('label', 'carnet__etiquette', 'Nouvelle note');
  const champ = creerElement('textarea', 'carnet__champ');
  // Un id unique pour relier l'étiquette au champ
  champ.id = 'modif-' + article.id;
  etiquette.htmlFor = champ.id;
  champ.maxLength = 500;
  champ.required = true;
  champ.rows = 4;
  champ.value = article.note;                // .value : du texte, jamais du HTML

  const enregistrer = creerElement('button', 'carnet__action', 'Enregistrer');
  enregistrer.type = 'submit';
  const annuler = creerElement('button', 'carnet__action', 'Annuler');
  annuler.type = 'button';

  formulaire.append(etiquette, champ, enregistrer, annuler);
  note.hidden = true;
  actions.hidden = true;
  fiche.insertBefore(formulaire, message);
  champ.focus();
  tendreFils(tableauCarnet);

  // Annuler : on remet la fiche comme avant
  annuler.addEventListener('click', function () {
    formulaire.remove();
    note.hidden = false;
    actions.hidden = false;
    message.hidden = true;
    tendreFils(tableauCarnet);
  });

  formulaire.addEventListener('submit', async function (evenement) {
    evenement.preventDefault();
    const nouvelle = champ.value.trim();
    if (nouvelle === '') {
      messageDans(message, 'La note ne peut pas être vide.', true);
      return;
    }
    enregistrer.disabled = true;
    try {
      const envoi = await ecrireDansCarnet('PUT', article.id, { note: nouvelle });
      if (envoi.statut === 200) {
        chargerCarnet();                     // on relit le carnet sur le serveur
        return;
      }
      messageEcriture(message, envoi.statut, envoi.resultat, 'modifié');
    } catch (erreur) {
      messageDans(message, 'Pas de connexion : la note n\'a pas été modifiée.', true);
    }
    enregistrer.disabled = false;
  });
}

// Retire un article du carnet, après confirmation
async function retirerArticle(fiche, article) {
  const message = fiche.querySelector('.carnet__message');
  if (!localStorage.getItem(CLE_SECRET)) {
    messageDans(message, 'Aucune clé enregistrée : tape ta clé dans Réglages pour retirer un article.', true);
    return;
  }
  // confirm() : boîte de dialogue OK / Annuler du navigateur (le titre y est du texte simple)
  if (!confirm('Retirer « ' + article.titre + ' » du carnet ?')) {
    return;
  }
  try {
    const envoi = await ecrireDansCarnet('DELETE', article.id);
    if (envoi.statut === 200) {
      chargerCarnet();
      return;
    }
    messageEcriture(message, envoi.statut, envoi.resultat, 'retiré');
  } catch (erreur) {
    messageDans(message, 'Pas de connexion : l\'article n\'a pas été retiré.', true);
  }
}


// =========================================================
// ÉTAPE 5 : les réglages (la clé d'écriture)
// =========================================================
// Pourquoi la clé n'est pas dans le code : une page web envoie tout son
// HTML et son JS au visiteur (Ctrl+U les montre). Une clé écrite dans
// app.js serait donc publique. On la tape une seule fois, et elle reste
// dans le localStorage de CE navigateur.

const formCle = document.getElementById('form-cle');
const champCle = document.getElementById('champ-cle');
const etatCle = document.getElementById('etat-cle');
const boutonEffacer = document.getElementById('bouton-effacer');

// Met à jour l'écran selon qu'une clé est enregistrée ou non.
// On dit seulement SI une clé existe, on n'affiche jamais son contenu.
function afficherEtatCle() {
  const cleEnregistree = localStorage.getItem(CLE_SECRET);
  if (cleEnregistree) {
    messageDans(etatCle, 'Une clé est enregistrée sur cet appareil. Tu peux en taper une nouvelle pour la remplacer.');
    boutonEffacer.hidden = false;
  } else {
    messageDans(etatCle, 'Aucune clé enregistrée : tape ta clé pour pouvoir garder des mouvements.');
    boutonEffacer.hidden = true;
  }
}

// Enregistrer la clé
formCle.addEventListener('submit', function (evenement) {
  evenement.preventDefault();               // pas de rechargement de la page
  const cle = champCle.value.trim();
  if (cle === '') {
    messageDans(etatCle, 'Le champ est vide : aucune clé enregistrée.', true);
    return;
  }
  localStorage.setItem(CLE_SECRET, cle);
  // On vide le champ tout de suite : la clé ne reste pas affichée, même masquée
  champCle.value = '';
  afficherEtatCle();
  // On garde le message de confirmation, plus précis que l'état
  messageDans(etatCle, 'Clé enregistrée. Elle sera vérifiée par le serveur au premier « Garder ».');
});

// Effacer la clé (utile sur un ordinateur partagé, ou pour tester le refus)
boutonEffacer.addEventListener('click', function () {
  localStorage.removeItem(CLE_SECRET);
  afficherEtatCle();
});

afficherEtatCle();


// =========================================================
// DÉCOR : les fils et les punaises (direction artistique)
// =========================================================
// Les SVG sont créés avec createElementNS et setAttribute : aucune
// chaîne HTML n'est interprétée (pas d'innerHTML).

const SVG = 'http://www.w3.org/2000/svg';    // "espace de noms" obligatoire pour créer du SVG en JS

// Petites icônes des boutons du carnet (tracés fixes, écrits ici)
const TRACES_ICONES = {
  crayon: 'M4 20 L5 15 L15 5 L19 9 L9 19 Z M13 7 L17 11',
  croix: 'M6 6 L18 18 M18 6 L6 18'
};

function creerIcone(nom) {
  const icone = document.createElementNS(SVG, 'svg');
  icone.setAttribute('viewBox', '0 0 24 24');
  icone.setAttribute('class', 'carnet__icone');
  icone.setAttribute('aria-hidden', 'true');
  const trace = document.createElementNS(SVG, 'path');
  trace.setAttribute('d', TRACES_ICONES[nom]);
  icone.append(trace);
  return icone;
}

// Centre d'un élément, en pixels, par rapport au coin du conteneur.
// boite.echelle : pendant l'animation de zoom, la vue est agrandie ou réduite,
// et getBoundingClientRect mesure la taille À L'ÉCRAN. On divise par l'échelle
// pour retrouver les vraies distances : le fil reste juste pendant le zoom.
function centreDe(element, boite) {
  const r = element.getBoundingClientRect();
  return {
    x: (r.left + r.width / 2 - boite.left) / boite.echelle,
    y: (r.top + r.height / 2 - boite.top) / boite.echelle
  };
}

// Ajoute au SVG un fil légèrement détendu entre deux points.
// "Q" = courbe de Bézier : le point de contrôle est un peu plus bas que le milieu,
// le fil "pend" donc comme un vrai fil.
function ajouterFil(svg, a, b) {
  const longueur = Math.hypot(b.x - a.x, b.y - a.y);
  const pente = Math.min(28, longueur * 0.08);
  const fil = document.createElementNS(SVG, 'path');
  fil.setAttribute('d', 'M' + a.x + ' ' + a.y + ' Q' + (a.x + b.x) / 2 + ' ' + ((a.y + b.y) / 2 + pente) + ' ' + b.x + ' ' + b.y);
  fil.setAttribute('class', 'fils__trait');
  svg.append(fil);
}

// Ajoute une tête de punaise : une ombre, la tête, un reflet
function ajouterPunaise(svg, p) {
  const formes = [
    ['fils__ombre', p.x + 2, p.y + 3, 7],
    ['fils__tete', p.x, p.y, 7],
    ['fils__reflet', p.x - 2.2, p.y - 2.2, 2.2]
  ];
  formes.forEach(function (forme) {
    const cercle = document.createElementNS(SVG, 'circle');
    cercle.setAttribute('class', forme[0]);
    cercle.setAttribute('cx', forme[1]);
    cercle.setAttribute('cy', forme[2]);
    cercle.setAttribute('r', forme[3]);
    svg.append(cercle);
  });
}

// Dessine les fils d'un conteneur (la vue du jour ou le tableau du carnet).
//   - les points d'attache sont les éléments [data-punaise] visibles ;
//   - carnet : chaque cadre pend à son propre fil, qui descend tout droit du haut ;
//   - bureau (vue du jour) : le fil part du bord gauche et sort par le bord droit.
function tendreFils(conteneur) {
  // On enlève les anciens fils
  conteneur.querySelectorAll(':scope > .fils').forEach(function (ancien) { ancien.remove(); });
  // Un élément caché (vue non affichée) n'a pas de taille : rien à dessiner
  if (conteneur.offsetParent === null) {
    return;
  }

  const boite = conteneur.getBoundingClientRect();
  // Échelle actuelle = largeur à l'écran / largeur réelle (offsetWidth ignore le zoom)
  boite.echelle = boite.width / conteneur.offsetWidth;
  const largeur = conteneur.offsetWidth;
  const hauteur = conteneur.offsetHeight;
  const points = Array.from(conteneur.querySelectorAll('[data-punaise]'))
    .filter(function (p) { return p.offsetParent !== null; })
    .map(function (p) { return centreDe(p, boite); });
  if (points.length === 0) {
    return;
  }

  const svg = document.createElementNS(SVG, 'svg');
  const estCarnet = conteneur === tableauCarnet;
  // Vue du jour : fil rouge. Carnet : fils fins et clairs (fils--suspension).
  svg.setAttribute('class', 'fils ' + (estCarnet ? 'fils--suspension' : 'fils--rouge'));
  svg.setAttribute('width', largeur);
  svg.setAttribute('height', hauteur);
  svg.setAttribute('aria-hidden', 'true');

  if (estCarnet) {
    // Carnet : un fil vertical, qui sort du HAUT DE L'ÉCRAN (le haut de la vue Carnet)
    // et descend jusqu'à l'attache de chaque cadre.
    // Le haut de la vue est au-dessus du carnet : sa position est donc négative (ex. -180).
    const vue = conteneur.closest('.vue');
    const hautDeLaVue = (vue.getBoundingClientRect().top - boite.top) / boite.echelle;
    points.forEach(function (p) {
      const fil = document.createElementNS(SVG, 'line');
      fil.setAttribute('class', 'fils__trait');
      fil.setAttribute('x1', p.x);
      fil.setAttribute('y1', hautDeLaVue);
      fil.setAttribute('x2', p.x);
      fil.setAttribute('y2', p.y);
      svg.append(fil);
    });
  } else {
    // Bureau : un seul fil rouge qui traverse tout, du bord gauche au bord droit
    const chemin = [{ x: 0, y: points[0].y + 20 }].concat(points, [{ x: largeur, y: points[points.length - 1].y + 40 }]);
    for (let i = 1; i < chemin.length; i++) {
      ajouterFil(svg, chemin[i - 1], chemin[i]);
    }
  }
  if (estCarnet) {
    // Carnet : les fils passent DERRIÈRE les cadres (fils--fond).
    // Pas de punaise : l'attache blanche du cadre est dessinée en CSS (_carnet.scss).
    svg.classList.add('fils--fond');
    conteneur.append(svg);
  } else {
    // Bureau : le fil rouge passe PAR-DESSUS les papiers, comme sur la photo
    points.forEach(function (p) { ajouterPunaise(svg, p); });
    conteneur.append(svg);
  }
}

// Quand la fenêtre change de taille, les éléments bougent : on redessine.
// requestAnimationFrame : on attend la prochaine image de l'écran (une seule fois même si
// l'événement arrive 50 fois pendant le redimensionnement).
let redessinPrevu = false;
window.addEventListener('resize', function () {
  if (redessinPrevu) {
    return;
  }
  redessinPrevu = true;
  requestAnimationFrame(function () {
    redessinPrevu = false;
    tendreFils(vueJour);
    tendreFils(tableauCarnet);
  });
});


// =========================================================
// ARTICLE DU CARNET : zoom dans une fiche, puis retour au tableau
// =========================================================
// Un clic sur une fiche du carnet :
//   1. le tableau "plonge" vers la fiche (il grossit autour d'elle et s'efface) ;
//   2. l'écran Article apparaît en zoomant depuis ce même point ;
//   3. on lit le résumé Wikipédia de CET article (une seule requête, pas de boucle).
// Au retour, c'est l'inverse : l'article rapetisse vers la fiche, et le
// tableau revient en dézoomant, à la même position de défilement.

const vueCarnet = document.getElementById('vue-carnet');
const vueArticle = document.getElementById('vue-article');
const ficheArticle = document.getElementById('fiche-article');
const messageArticle = document.getElementById('message-article');
const memoArticle = document.getElementById('memo-article');
const memoDate = document.getElementById('memo-date');
const memoNote = document.getElementById('memo-note');
const boutonRetour = document.getElementById('bouton-retour');

// Ce qu'il faut pour revenir au bon endroit : le défilement et le point de zoom
let retourCarnet = null;

// Le système demande-t-il moins d'animations ?
function moinsDAnimations() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Joue une animation de SORTIE sur une vue (classe vue--plonge ou vue--recul),
// puis appelle "ensuite". Le setTimeout est une sécurité si l'événement
// animationend n'arrive jamais (onglet en arrière-plan, par exemple).
function sortirDeLaVue(vue, classe, origine, ensuite) {
  if (moinsDAnimations()) {
    ensuite();
    return;
  }
  let fini = false;
  function finir() {
    if (fini) {
      return;
    }
    fini = true;
    vue.classList.remove(classe);
    ensuite();
  }
  vue.classList.remove('vue--zoom-avant', 'vue--zoom-arriere', 'vue--fondu');
  vue.style.transformOrigin = origine;
  vue.classList.add(classe);
  vue.addEventListener('animationend', finir, { once: true });
  setTimeout(finir, 700);
}

function ouvrirArticleDuCarnet(fiche, article) {
  // Le centre de la fiche cliquée, à l'écran et dans la vue Carnet
  const r = fiche.getBoundingClientRect();
  const boiteCarnet = vueCarnet.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  retourCarnet = {
    defilement: window.scrollY,
    origineCarnet: (x - boiteCarnet.left) + 'px ' + (y - boiteCarnet.top) + 'px',
    // L'article s'affiche en haut de page : son point de zoom est le même point de l'écran
    origineArticle: x + 'px ' + y + 'px'
  };

  // Le bouton "retour" du téléphone (ou du navigateur) doit revenir au carnet :
  // on ajoute une étape dans l'historique, sans changer de page.
  history.pushState({ article: true }, '');

  sortirDeLaVue(vueCarnet, 'vue--plonge', retourCarnet.origineCarnet, function () {
    window.scrollTo(0, 0);
    remplirArticle(article);
    afficherVue('article', { origine: retourCarnet.origineArticle });
    tendreFils(vueArticle);
  });
}

// Remplit l'écran Article : la note tout de suite, puis le résumé Wikipédia
async function remplirArticle(article) {
  ficheArticle.replaceChildren();
  messageDans(messageArticle, 'Ouverture du dossier…');

  // Le bloc-notes avec ma note (textContent, comme partout)
  const date = dateLisible(article.date);
  memoDate.textContent = date ? 'Gardé le ' + date : '';
  memoDate.dateTime = String(article.date).replace(' ', 'T');
  memoNote.textContent = article.note;
  memoArticle.hidden = false;

  try {
    const resume = await chargerArticle(article.titre,
      'Hors ligne : cet article n\'a pas encore été ouvert sur cet appareil. Reconnecte-toi pour le lire. Ta note est juste en dessous.');
    afficherFiche(resume, article.titre, ficheArticle, vueArticle);
    messageArticle.hidden = true;
  } catch (erreur) {
    messageDans(messageArticle, erreur.message, true);
  }
  tendreFils(vueArticle);
}

// Retour au carnet (bouton « Retour » ou bouton retour du téléphone)
function fermerArticle() {
  if (vueArticle.hidden) {
    return;
  }
  const retour = retourCarnet || { defilement: 0, origineCarnet: '', origineArticle: '' };
  sortirDeLaVue(vueArticle, 'vue--recul', retour.origineArticle, function () {
    // recharger: false : le carnet est déjà affiché, on ne le relit pas
    afficherVue('carnet', { origine: retour.origineCarnet, recharger: false });
    window.scrollTo(0, retour.defilement);
    tendreFils(tableauCarnet);
  });
}

// Le bouton « Retour » recule dans l'historique : c'est l'événement popstate
// (ci-dessous) qui ferme l'article. Ainsi, le bouton de l'app et celui du
// téléphone font exactement la même chose.
boutonRetour.addEventListener('click', function () {
  history.back();
});

window.addEventListener('popstate', function () {
  fermerArticle();
});


// =========================================================
// INSTALLER L'APP (bouton « Installer » de l'en-tête)
// =========================================================
// Quand l'app est installable (manifeste + service worker + https ou localhost),
// Chrome et Android envoient l'événement "beforeinstallprompt". On le garde de
// côté et on montre notre bouton ; au clic, on affiche la fenêtre d'installation.
// (Safari sur iPhone n'envoie pas cet événement : le texte de Réglages explique comment faire.)

const boutonInstaller = document.getElementById('bouton-installer');
const etatInstallation = document.getElementById('etat-installation');
let invitationInstallation = null;

window.addEventListener('beforeinstallprompt', function (evenement) {
  evenement.preventDefault();                // on décide nous-mêmes quand proposer l'installation
  invitationInstallation = evenement;
  boutonInstaller.hidden = false;
  etatInstallation.textContent = 'L\'app peut être installée : utilise le bouton « Installer » en haut à droite.';
});

boutonInstaller.addEventListener('click', async function () {
  if (!invitationInstallation) {
    return;
  }
  invitationInstallation.prompt();           // ouvre la fenêtre "Installer l'application ?"
  await invitationInstallation.userChoice;   // attend la réponse (installer ou annuler)
  invitationInstallation = null;             // une invitation ne sert qu'une fois
  boutonInstaller.hidden = true;
});

// L'app vient d'être installée
window.addEventListener('appinstalled', function () {
  boutonInstaller.hidden = true;
  etatInstallation.textContent = 'L\'app est installée. Fais un clic droit (ordinateur) ou un appui long (Android) sur son icône pour voir les raccourcis.';
});

// L'app est déjà ouverte en mode installé (sans barre d'adresse)
if (window.matchMedia('(display-mode: standalone)').matches) {
  etatInstallation.textContent = 'Tu utilises l\'app installée. Ses raccourcis sont sur son icône (clic droit ou appui long).';
}


// =========================================================
// DÉMARRAGE (en dernier : toutes les fonctions et constantes existent déjà)
// =========================================================

// On lit ?vue=... dans l'adresse. Sert à ta fonction perso (raccourcis de l'icône) :
// le raccourci "Mon carnet" ouvrira index.html?vue=carnet
const parametres = new URLSearchParams(window.location.search);
const vueDemandee = parametres.get('vue');
const vuesPermises = ['jour', 'carnet', 'reglages'];

if (vuesPermises.includes(vueDemandee)) {
  afficherVue(vueDemandee);
} else {
  afficherVue('jour');
}

// L'article du jour se charge toujours, même si on ouvre directement le Carnet
demarrerJour();

// Étape 6 : on enregistre le service worker (sw.js), si le navigateur le permet.
// Chemin relatif : sw.js est à côté de index.html.
// Il ne marche qu'en http://localhost ou en https (jamais en file://).
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(function () {
    // L'app fonctionne quand même sans service worker (seulement pas hors ligne)
    console.warn('Service worker non enregistré');
  });
}
