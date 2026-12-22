// =========================================================
// Service worker — Un mouvement par jour (écrit à la main, sans générateur)
//
// Un service worker est un script qui tourne À CÔTÉ de la page, dans le
// navigateur. Il peut intercepter chaque requête de l'app (événement
// "fetch") et répondre avec une copie gardée dans le cache.
//
// Étape 6 : à l'installation, on met en cache les fichiers de l'app
// (page, CSS, JS, manifeste, icônes), puis on les sert "cache d'abord".
//
// Il est à la racine du site (à côté de index.html) : il contrôle
// donc tout le dossier de l'app.
// =========================================================

// Nom du cache. À CHANGER (v2, v3...) à chaque modification d'un fichier
// de la liste ci-dessous : sinon les visiteurs gardent l'ancienne version.
const CACHE_APP = 'mouvement-app-v1';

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


// ---------- 1. Installation : remplir le cache ----------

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
  evenement.waitUntil(
    caches.keys().then(function (noms) {
      return Promise.all(
        noms
          // On garde seulement le cache actuel ; les autres (anciennes versions) partent
          .filter(function (nom) { return nom !== CACHE_APP; })
          .map(function (nom) { return caches.delete(nom); })
      );
    }).then(function () {
      // Le service worker contrôle tout de suite les pages déjà ouvertes
      return self.clients.claim();
    })
  );
});


// ---------- 3. Requêtes : "cache d'abord" pour l'app ----------

self.addEventListener('fetch', function (evenement) {
  const requete = evenement.request;
  const adresse = new URL(requete.url);

  // On ne s'occupe que des lectures (GET). Un POST vers le carnet passe tel quel.
  if (requete.method !== 'GET') {
    return;
  }

  // Ouverture de la page (y compris index.html?vue=carnet des raccourcis) :
  // on sert index.html depuis le cache. ignoreSearch : on ignore le ?vue=...
  // car c'est la même page ; c'est app.js qui lit ?vue= pour choisir l'écran.
  if (requete.mode === 'navigate') {
    evenement.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then(function (copie) {
        return copie || fetch(requete);
      })
    );
    return;
  }

  // Les autres fichiers de NOTRE site (CSS, JS, icônes, manifeste) :
  // cache d'abord, réseau seulement si le fichier n'est pas en cache.
  // (L'API, la liste et Wikipédia seront traitées à l'étape 7.)
  if (adresse.origin === self.location.origin && !adresse.pathname.includes('/api/')) {
    evenement.respondWith(
      caches.match(requete).then(function (copie) {
        return copie || fetch(requete);
      })
    );
  }
  // Tout le reste n'est pas intercepté : le navigateur fait comme d'habitude.
});
