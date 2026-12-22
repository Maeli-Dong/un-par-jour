// =========================================================
// Un mouvement par jour — app.js
// Étape 1 : passer d'un écran à l'autre (Du jour / Carnet / Réglages)
// Étape 2 : lire la liste, calculer le titre du jour, afficher la fiche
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
}

// Au clic sur un bouton du menu, on affiche sa vue
boutons.forEach(function (bouton) {
  bouton.addEventListener('click', function () {
    afficherVue(bouton.dataset.cible);
  });
});

// Au démarrage : on lit ?vue=... dans l'adresse.
// Ça servira pour ta fonction perso (raccourcis de l'icône) :
// "Mon carnet" ouvrira index.html?vue=carnet
const parametres = new URLSearchParams(window.location.search);
const vueDemandee = parametres.get('vue');
const vuesPermises = ['jour', 'carnet', 'reglages'];

if (vuesPermises.includes(vueDemandee)) {
  afficherVue(vueDemandee);
} else {
  afficherVue('jour');
}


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
    const reponse = await fetch(URL_LISTE);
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
    // fetch n'échoue de cette façon que s'il n'y a pas de réseau du tout
    throw new Error('Pas de connexion : impossible d\'ouvrir le dossier du jour. Reconnecte-toi puis recharge la page.');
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

demarrerJour();
