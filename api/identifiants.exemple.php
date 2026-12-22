<?php
// =========================================================
// MODÈLE des identifiants (ce fichier-ci va dans Git, il ne contient AUCUN secret).
//
// Pour l'utiliser :
//   1. Copier ce fichier sous le nom  identifiants.php  (dans le même dossier api/)
//   2. Remplir les vraies valeurs dans identifiants.php
// identifiants.php est dans .gitignore : il ne part jamais sur GitHub.
// =========================================================

// Connexion à la base MySQL
const BD_HOTE = 'localhost';
const BD_NOM  = 'nom_de_la_base';
const BD_UTILISATEUR = 'utilisateur';
const BD_MOT_DE_PASSE = '';

// La clé d'écriture du carnet : celle qu'on tape dans Réglages.
// Elle est envoyée par l'app dans l'en-tête X-Cle.
const CLE_ECRITURE = 'remplacer-par-une-longue-cle-au-hasard';
