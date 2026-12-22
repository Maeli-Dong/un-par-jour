// =========================================================
// Un mouvement par jour — app.js
// Étape 1 : passer d'un écran à l'autre (Du jour / Carnet / Réglages)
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
