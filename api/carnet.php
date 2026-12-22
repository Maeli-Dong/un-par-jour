<?php
// =========================================================
// API du carnet — Un mouvement par jour
//
//   GET  api/carnet.php   → lecture publique : { "data": [ {id, titre, note, date}, ... ] }
//   POST api/carnet.php   → ajout, avec la clé dans l'en-tête X-Cle
//                           corps JSON : { "titre": "...", "note": "..." }
//
// Réponses : { "data": ... } si tout va bien, { "erreur": "..." } sinon.
// Codes : 200 lecture, 201 créé, 400 pas du JSON, 401 clé absente ou fausse,
//         405 autre méthode, 422 note ou titre invalide, 500 problème serveur.
// =========================================================

// Ne jamais afficher les erreurs PHP en ligne (elles montreraient des chemins de fichiers)
ini_set('display_errors', '0');

// Toutes les réponses sont du JSON en UTF-8
header('Content-Type: application/json; charset=utf-8');

// Les identifiants (base + clé) sont dans un fichier à part, ignoré par Git.
// __DIR__ = le dossier de ce fichier-ci (api/)
// S'il manque (oublié en FTP), on répond quand même en JSON plutôt qu'une page d'erreur.
// (refuser() est définie plus bas : PHP connaît toutes les fonctions du fichier dès le départ.)
if (!is_file(__DIR__ . '/identifiants.php')) {
  refuser(500, 'Le carnet n\'est pas encore configuré sur le serveur.');
}
require __DIR__ . '/identifiants.php';


// ---------- Petits outils ----------

// Envoie une réponse JSON avec un code HTTP, puis arrête le script.
function repondre($code, $contenu) {
  http_response_code($code);
  // JSON_UNESCAPED_UNICODE : garde les accents lisibles ("é" et pas "\u00e9")
  echo json_encode($contenu, JSON_UNESCAPED_UNICODE);
  exit;
}

// Raccourci pour les refus : { "erreur": "message" }
function refuser($code, $message) {
  repondre($code, ['erreur' => $message]);
}

// Ouvre la connexion à MySQL avec PDO
function connecter() {
  $adresse = 'mysql:host=' . BD_HOTE . ';dbname=' . BD_NOM . ';charset=utf8mb4';
  return new PDO($adresse, BD_UTILISATEUR, BD_MOT_DE_PASSE, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,       // une erreur SQL lance une exception (attrapée plus bas)
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,  // les lignes arrivent en tableaux ['titre' => ...]
    PDO::ATTR_EMULATE_PREPARES => false,               // vraies requêtes préparées côté MySQL
  ]);
}


// ---------- Lecture : GET ----------

function lireCarnet() {
  $bd = connecter();
  // Les plus récents d'abord. "id DESC" départage deux notes gardées à la même seconde.
  // Aucune donnée reçue dans cette requête : pas besoin de la préparer.
  $requete = $bd->query(
    'SELECT id, titre, note, date_creation AS date
     FROM carnet
     ORDER BY date_creation DESC, id DESC'
  );
  repondre(200, ['data' => $requete->fetchAll()]);
}


// ---------- Écriture : POST ----------

function ajouterAuCarnet() {
  // 1. La clé. PHP range l'en-tête "X-Cle" dans $_SERVER['HTTP_X_CLE'].
  //    ?? '' : si l'en-tête est absent, on prend une chaîne vide.
  $cleRecue = $_SERVER['HTTP_X_CLE'] ?? '';
  // hash_equals compare deux textes en un temps constant :
  // on ne peut pas deviner la clé en mesurant le temps de réponse.
  if ($cleRecue === '' || !hash_equals(CLE_ECRITURE, $cleRecue)) {
    refuser(401, 'Clé absente ou incorrecte : rien n\'a été gardé.');
  }

  // 2. Le corps de la requête doit être du JSON (un objet)
  $corps = json_decode(file_get_contents('php://input'), true);
  if (!is_array($corps)) {
    refuser(400, 'Le corps de la requête doit être du JSON.');
  }

  // 3. Les champs. is_string vérifie qu'on a bien reçu du texte ;
  //    trim enlève les espaces autour (une note faite d'espaces est donc vide).
  $titre = isset($corps['titre']) && is_string($corps['titre']) ? trim($corps['titre']) : '';
  $note  = isset($corps['note'])  && is_string($corps['note'])  ? trim($corps['note'])  : '';

  if ($titre === '') {
    refuser(422, 'Le titre est manquant.');
  }
  // mb_strlen compte les caractères (strlen compterait les octets : "é" = 2)
  if (mb_strlen($titre, 'UTF-8') > 255) {
    refuser(422, 'Le titre est trop long (255 caractères maximum).');
  }
  if ($note === '') {
    refuser(422, 'La note est obligatoire.');
  }
  if (mb_strlen($note, 'UTF-8') > 500) {
    refuser(422, 'La note est trop longue (500 caractères maximum).');
  }

  // 4. Requête PRÉPARÉE : les ? sont des places réservées.
  //    MySQL reçoit les données à part, elles ne sont jamais collées dans le SQL
  //    (protection contre l'injection SQL).
  $bd = connecter();
  $requete = $bd->prepare('INSERT INTO carnet (titre, note) VALUES (?, ?)');
  $requete->execute([$titre, $note]);

  // On renvoie la ligne créée (avec son id et sa date)
  $id = $bd->lastInsertId();
  $lecture = $bd->prepare('SELECT id, titre, note, date_creation AS date FROM carnet WHERE id = ?');
  $lecture->execute([$id]);
  repondre(201, ['data' => $lecture->fetch()]);
}


// ---------- Aiguillage selon la méthode ----------

try {
  $methode = $_SERVER['REQUEST_METHOD'];
  if ($methode === 'GET') {
    lireCarnet();
  } elseif ($methode === 'POST') {
    ajouterAuCarnet();
  } else {
    // L'en-tête Allow indique les méthodes acceptées
    header('Allow: GET, POST');
    refuser(405, 'Méthode non autorisée : utilise GET ou POST.');
  }
} catch (Throwable $erreur) {
  // Problème de base de données ou autre : message neutre,
  // sans détail SQL ni chemin de fichier.
  refuser(500, 'Le carnet est momentanément indisponible.');
}
