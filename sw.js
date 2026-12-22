// =========================================================
// Service worker — Un mouvement par jour (écrit à la main, sans générateur)
//
// Un service worker est un script qui tourne À CÔTÉ de la page, dans le
// navigateur. Il peut intercepter chaque requête de l'app (événement
// "fetch") et répondre avec une copie gardée dans le cache.
//
// Trois caches, trois stratégies :
//   1. L'app (page, CSS, JS, icônes)      → CACHE D'ABORD (étape 6)
//   2. Le carnet et l'article du jour     → RÉSEAU D'ABORD, copie de secours (étape 7)
//   3. Les images des articles vus        → CACHE D'ABORD (bonus : visibles hors ligne)
// La liste des titres est gérée dans la page (localStorage, étape 2).
//
// Il est à la racine du site (à côté de index.html) : il contrôle
// donc tout le dossier de l'app.
// =========================================================

// Noms des caches. Changer CACHE_APP (v3, v4...) à chaque modification
// d'un fichier de l'app : sinon les visiteurs gardent l'ancienne version.
const CACHE_APP = 'mouvement-app-v11';
const CACHE_DONNEES = 'mouvement-donnees-v1';
const CACHE_IMAGES = 'mouvement-images-v1';

// Nombre maximum d'images et de résumés gardés (les plus anciens sont supprimés)
const MAX_IMAGES = 30;
const MAX_RESUMES = 30;

// Les fichiers de l'app. Chemins relatifs : ils se lisent à partir de
// l'emplacement de sw.js, donc ça marche en local (sous-dossier) et en ligne.
const FICHIERS_APP = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './manifest.json',
  './icons/icone.svg',
  './icons/icone-192.png',
  './icons/icone-512.png'
];


// ---------- 1. Installation : remplir le cache de l'app ----------

self.addEventListener('install', function (evenement) {
  // waitUntil : l'installation n'est finie que quand tout est en cache.
  // Si un seul fichier manque, l'installation échoue (et sera retentée).
  evenement.waitUntil(
    caches.open(CACHE_APP).then(function (cache) {
      return cache.addAll(FICHIERS_APP);
    })
  );
  // La nouvelle version prend la place de l'ancienne sans attendre
  // que tous les onglets soient fermés.
  self.skipWaiting();
});


// ---------- 2. Activation : supprimer les anciens caches ----------

self.addEventListener('activate', function (evenement) {
  const cachesActuels = [CACHE_APP, CACHE_DONNEES, CACHE_IMAGES];
  evenement.waitUntil(
    caches.keys().then(function (noms) {
      return Promise.all(
        noms
          // On garde les 3 caches actuels ; les autres (anciennes versions) partent
          .filter(function (nom) { return !cachesActuels.includes(nom); })
          .map(function (nom) { return caches.delete(nom); })
      );
    }).then(function () {
      // Le service worker contrôle tout de suite les pages déjà ouvertes
      return self.clients.claim();
    })
  );
});


// ---------- 3. Les stratégies ----------

// CACHE D'ABORD : la copie du cache si elle existe, sinon le réseau.
function cacheDabord(requete) {
  return caches.match(requete).then(function (copie) {
    return copie || fetch(requete);
  });
}

// RÉSEAU D'ABORD : on demande au réseau. Si ça marche, on range une copie
// dans le cache (pour la prochaine fois hors ligne) et on la renvoie.
// Si le réseau échoue (hors ligne), on renvoie la dernière copie gardée.
function reseauDabord(requete, nettoyer) {
  return fetch(requete)
    .then(function (reponse) {
      // On ne garde que les bonnes réponses (pas un 404, un 429 ou un 500)
      if (reponse.ok) {
        // clone() : une réponse ne se lit qu'une fois ; on en fait une copie pour le cache
        const copie = reponse.clone();
        caches.open(CACHE_DONNEES).then(function (cache) {
          return cache.put(requete, copie).then(function () {
            if (nettoyer) {
              return nettoyer(cache, requete);
            }
          });
        });
      }
      return reponse;
    })
    .catch(function () {
      // Pas de réseau : la copie de secours, s'il y en a une
      return caches.match(requete).then(function (copie) {
        // Response.error() fait échouer le fetch de la page, qui affiche alors son message
        return copie || Response.error();
      });
    });
}

// Pour les résumés : on garde les MAX_RESUMES derniers ouverts (l'article du jour
// et ceux ouverts depuis le carnet), les plus anciens sont supprimés.
// La règle « article du jour hors ligne seulement s'il a été ouvert ce jour-là »
// est vérifiée par la page (app.js, case jour-ouvert de localStorage).
function garderLesDerniersResumes(cache) {
  return cache.keys().then(function (cles) {
    const resumes = cles.filter(function (cle) { return cle.url.includes('/page/summary/'); });
    // keys() rend les entrées dans l'ordre d'ajout : on supprime les plus anciennes
    const enTrop = resumes.length - MAX_RESUMES;
    return Promise.all(resumes.slice(0, Math.max(0, enTrop)).map(function (cle) { return cache.delete(cle); }));
  });
}

// Pour les images : cache d'abord, et on garde au maximum MAX_IMAGES images.
function imageCacheDabord(requete) {
  return caches.open(CACHE_IMAGES).then(function (cache) {
    return cache.match(requete).then(function (copie) {
      if (copie) {
        return copie;
      }
      return fetch(requete).then(function (reponse) {
        // Une image d'un autre site arrive en réponse "opaque" (status 0) :
        // on ne peut pas lire son contenu, mais on peut la ranger et la réafficher.
        if (reponse.ok || reponse.type === 'opaque') {
          cache.put(requete, reponse.clone()).then(function () {
            return cache.keys();
          }).then(function (cles) {
            // keys() rend les images dans l'ordre d'ajout : on supprime les plus anciennes
            const enTrop = cles.length - MAX_IMAGES;
            for (let i = 0; i < enTrop; i++) {
              cache.delete(cles[i]);
            }
          });
        }
        return reponse;
      });
    });
  });
}


// ---------- 4. Aiguillage de chaque requête ----------

self.addEventListener('fetch', function (evenement) {
  const requete = evenement.request;
  const adresse = new URL(requete.url);

  // On ne s'occupe que des lectures (GET). Un POST vers le carnet passe tel quel.
  if (requete.method !== 'GET') {
    return;
  }

  // a) Ouverture de la page (y compris index.html?vue=carnet des raccourcis) :
  //    index.html depuis le cache. ignoreSearch : on ignore le ?vue=...
  //    car c'est la même page ; c'est app.js qui lit ?vue= pour choisir l'écran.
  if (requete.mode === 'navigate') {
    evenement.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then(function (copie) {
        return copie || fetch(requete);
      })
    );
    return;
  }

  // b) Le carnet (notre API) : réseau d'abord
  if (adresse.origin === self.location.origin && adresse.pathname.includes('/api/')) {
    evenement.respondWith(reseauDabord(requete));
    return;
  }

  // c) Le résumé Wikipédia : réseau d'abord, on garde les 30 derniers
  if (adresse.hostname === 'fr.wikipedia.org' && adresse.pathname.includes('/page/summary/')) {
    evenement.respondWith(reseauDabord(requete, garderLesDerniersResumes));
    return;
  }

  // d) Les images de Wikipédia (bonus) : cache d'abord
  if (requete.destination === 'image' && adresse.hostname.endsWith('wikimedia.org')) {
    evenement.respondWith(imageCacheDabord(requete));
    return;
  }

  // e) Les autres fichiers de notre site (CSS, JS, icônes, manifeste) : cache d'abord
  if (adresse.origin === self.location.origin) {
    evenement.respondWith(cacheDabord(requete));
  }
  // Tout le reste (la liste opensheet) n'est pas intercepté :
  // la page gère elle-même le repli sur localStorage.
});
