// =========================================================
// Un mouvement par jour — app.js
// Étape 1 : passer d'un écran à l'autre (Du jour / Carnet / Réglages)
// Étape 2 : lire la liste, calculer le titre du jour, afficher la fiche
// Étape 4 : garder une note et lire le carnet
// Étape 5 : enregistrer la clé dans Réglages
// Étape 6 : enregistrer le service worker (sw.js)
// Étape 7 : hors ligne (date des données du carnet, messages)
// =========================================================

// Toutes les sections qui sont des "vues" (écrans)
const vues = document.querySelectorAll('.vue');
// Tous les boutons du menu du bas
const boutons = document.querySelectorAll('.menu__bouton');

// Affiche la vue demandée et cache les autres
function afficherVue(nom) {
  vues.forEach(function (vue) {
    // hidden = true cache la section, false la montre
    vue.hidden = vue.dataset.vue !== nom;
  });
  boutons.forEach(function (bouton) {
    // aria-current indique quel bouton est actif (utile pour le style)
    if (bouton.dataset.cible === nom) {
      bouton.setAttribute('aria-current', 'page');
    } else {
      bouton.removeAttribute('aria-current');
    }
  });
  // Étape 4 : à chaque ouverture du Carnet, on relit le carnet sur le serveur
  if (nom === 'carnet') {
    chargerCarnet();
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
async function chargerArticle(titre) {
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
    throw new Error('Hors ligne : le dossier du jour n\'a pas encore été ouvert aujourd\'hui sur cet appareil. Reconnecte-toi pour le découvrir.');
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
function afficherFiche(article, titreDemande) {
  ficheJour.replaceChildren();               // vide la zone (au cas où)

  const fiche = creerElement('article', 'fiche');

  // Titre : celui de Wikipédia, sinon celui de la liste
  const titre = article.title || titreDemande;

  // Adresse de l'article complet. Si Wikipédia ne la donne pas, on la fabrique.
  let lien = 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(titre.replace(/ /g, '_'));
  if (article.content_urls && article.content_urls.desktop && article.content_urls.desktop.page) {
    lien = article.content_urls.desktop.page;
  }

  // Image : seulement si Wikipédia en fournit une
  if (article.thumbnail && article.thumbnail.source) {
    const photo = creerElement('figure', 'fiche__photo');
    const image = creerElement('img', 'fiche__image');
    image.src = article.thumbnail.source;
    image.alt = 'Illustration de l\'article « ' + titre + ' »';
    image.loading = 'lazy';
    photo.append(image);
    fiche.append(photo);
  }

  fiche.append(creerElement('h3', 'fiche__titre', titre));

  // Description courte (ex. "mouvement artistique d'avant-garde...") : seulement si elle existe
  if (article.description) {
    fiche.append(creerElement('p', 'fiche__description', article.description));
  }

  // Le texte du résumé, sans espaces autour
  const texte = (article.extract || '').trim();

  if (article.type === 'disambiguation') {
    // Page d'homonymie : le titre désigne plusieurs articles différents
    fiche.append(creerElement('p', 'fiche__texte fiche__texte--vide',
      'Ce titre correspond à plusieurs articles (page d\'homonymie). Ouvre Wikipédia pour choisir le bon.'));
  } else if (texte.length < 40) {
    // Texte vide ou presque (moins de 40 caractères) : on l'explique au lieu de laisser un trou
    fiche.append(creerElement('p', 'fiche__texte fiche__texte--vide',
      'Wikipédia ne propose pas encore de résumé pour ce mouvement. L\'article complet est disponible ci-dessous.'));
  } else {
    fiche.append(creerElement('p', 'fiche__texte', texte));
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
  fiche.append(source);

  ficheJour.append(fiche);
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

  try {
    const article = await chargerArticle(titre);
    afficherFiche(article, titre);
    // Étape 4 : on retient le titre à garder et on montre le formulaire sous la fiche
    titreAGarder = article.title || titre;
    formGarder.hidden = false;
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

// Le titre de l'article affiché (rempli par demarrerJour quand la fiche est prête)
let titreAGarder = '';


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
      body: JSON.stringify({ titre: titreAGarder, note: note })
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

// Construit une fiche par article gardé : titre, date, note
function afficherCarnet(articles) {
  listeCarnet.replaceChildren();

  if (articles.length === 0) {
    messageDans(messageCarnet, 'Le carnet est vide : garde ton premier mouvement depuis l\'écran « Du jour ».');
    return;
  }
  messageCarnet.hidden = true;

  articles.forEach(function (article) {
    const fiche = creerElement('li', 'carnet__fiche');
    fiche.append(creerElement('h3', 'carnet__titre', article.titre));

    // <time> avec datetime : la date est aussi lisible par les machines
    const date = dateLisible(article.date);
    if (date) {
      const temps = creerElement('time', 'carnet__date', 'Gardé le ' + date);
      temps.dateTime = String(article.date).replace(' ', 'T');
      fiche.append(temps);
    }

    fiche.append(creerElement('p', 'carnet__note', article.note));
    listeCarnet.append(fiche);
  });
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
