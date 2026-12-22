<?php
// =========================================================
// API du carnet — Un mouvement par jour
//
//   GET  api/carnet.php   → lecture publique : { "data": [ {id, titre, note, date}, ... ] }
//   POST api/carnet.php   → ajout, avec la clé dans l'en-tête X-Cle
//                           corps JSON : { "titre": "...", "note": "...", "image": "https://...wikimedia.org/..." (facultatif) }
//   PUT  api/carnet.php?id=3    → modifier la note (bonus), avec la clé
//                                 corps JSON : { "note": "..." }
//   DELETE api/carnet.php?id=3  → retirer l'article (bonus), avec la clé
//
// Réponses : { "data": ... } si tout va bien, { "erreur": "..." } sinon.
// Codes : 200 lecture/modif/retrait, 201 créé, 400 pas du JSON, 401 clé absente
//         ou fausse, 404 article introuvable, 405 autre méthode,
//         422 note, titre ou id invalide, 500 problème serveur.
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
    'SELECT id, titre, note, image, date_creation AS date
     FROM carnet
     ORDER BY date_creation DESC, id DESC'
  );
  repondre(200, ['data' => $requete->fetchAll()]);
}


// ---------- Outils pour les écritures (POST, PUT, DELETE) ----------

// Vérifie la clé. PHP range l'en-tête "X-Cle" dans $_SERVER['HTTP_X_CLE'].
// ?? '' : si l'en-tête est absent, on prend une chaîne vide.
// hash_equals compare deux textes en un temps constant :
// on ne peut pas deviner la clé en mesurant le temps de réponse.
function verifierCle() {
  $cleRecue = $_SERVER['HTTP_X_CLE'] ?? '';
  if ($cleRecue === '' || !hash_equals(CLE_ECRITURE, $cleRecue)) {
    refuser(401, 'Clé absente ou incorrecte : rien n\'a été modifié.');
  }
}

// Lit le corps JSON (un objet), sinon 400
function lireCorpsJson() {
  $corps = json_decode(file_get_contents('php://input'), true);
  if (!is_array($corps)) {
    refuser(400, 'Le corps de la requête doit être du JSON.');
  }
  return $corps;
}

// Lit et vérifie la note : obligatoire, 500 caractères maximum.
// is_string vérifie qu'on a bien reçu du texte ;
// trim enlève les espaces autour (une note faite d'espaces est donc vide).
function lireNote($corps) {
  $note = isset($corps['note']) && is_string($corps['note']) ? trim($corps['note']) : '';
  if ($note === '') {
    refuser(422, 'La note est obligatoire.');
  }
  // mb_strlen compte les caractères (strlen compterait les octets : "é" = 2)
  if (mb_strlen($note, 'UTF-8') > 500) {
    refuser(422, 'La note est trop longue (500 caractères maximum).');
  }
  return $note;
}

// Lit le numéro de l'article dans l'adresse (?id=3). ctype_digit : seulement des chiffres.
function lireId() {
  $id = $_GET['id'] ?? '';
  if (!is_string($id) || !ctype_digit($id) || (int) $id < 1) {
    refuser(422, 'Numéro d\'article manquant ou invalide.');
  }
  return (int) $id;
}

// Relit une ligne du carnet (ou false si elle n'existe pas)
function lireLigne($bd, $id) {
  $lecture = $bd->prepare('SELECT id, titre, note, image, date_creation AS date FROM carnet WHERE id = ?');
  $lecture->execute([$id]);
  return $lecture->fetch();
}


// ---------- Écriture : POST (ajouter) ----------

function ajouterAuCarnet() {
  // 1. La clé, 2. le JSON, 3. les champs
  verifierCle();
  $corps = lireCorpsJson();

  $titre = isset($corps['titre']) && is_string($corps['titre']) ? trim($corps['titre']) : '';
  if ($titre === '') {
    refuser(422, 'Le titre est manquant.');
  }
  if (mb_strlen($titre, 'UTF-8') > 255) {
    refuser(422, 'Le titre est trop long (255 caractères maximum).');
  }
  $note = lireNote($corps);

  // Image (facultative, bonus) : seulement une adresse https de Wikimedia,
  // pour que personne ne puisse faire afficher une image d'un autre site.
  $image = isset($corps['image']) && is_string($corps['image']) ? trim($corps['image']) : '';
  if ($image !== '') {
    $hote = parse_url($image, PHP_URL_HOST);
    $valide = mb_strlen($image, 'UTF-8') <= 500
      && parse_url($image, PHP_URL_SCHEME) === 'https'
      && is_string($hote)
      && preg_match('/(^|\.)wikimedia\.org$/', $hote) === 1;
    if (!$valide) {
      refuser(422, 'Adresse d\'image invalide.');
    }
  }

  // 4. Requête PRÉPARÉE : les ? sont des places réservées.
  //    MySQL reçoit les données à part, elles ne sont jamais collées dans le SQL
  //    (protection contre l'injection SQL).
  $bd = connecter();
  $requete = $bd->prepare('INSERT INTO carnet (titre, note, image) VALUES (?, ?, ?)');
  // Pas d'image : on enregistre NULL (case vide) plutôt qu'un texte vide
  $requete->execute([$titre, $note, $image === '' ? null : $image]);

  // On renvoie la ligne créée (avec son id et sa date)
  repondre(201, ['data' => lireLigne($bd, $bd->lastInsertId())]);
}


// ---------- Bonus : PUT (modifier la note) ----------

function modifierNote() {
  verifierCle();
  $id = lireId();
  $note = lireNote(lireCorpsJson());

  $bd = connecter();
  if (!lireLigne($bd, $id)) {
    refuser(404, 'Cet article n\'est pas dans le carnet.');
  }
  // Requête préparée : la note et l'id sont envoyés à part
  $requete = $bd->prepare('UPDATE carnet SET note = ? WHERE id = ?');
  $requete->execute([$note, $id]);
  repondre(200, ['data' => lireLigne($bd, $id)]);
}


// ---------- Bonus : DELETE (retirer un article) ----------

function retirerDuCarnet() {
  verifierCle();
  $id = lireId();

  $bd = connecter();
  $requete = $bd->prepare('DELETE FROM carnet WHERE id = ?');
  $requete->execute([$id]);
  // rowCount : nombre de lignes supprimées (0 si l'id n'existait pas)
  if ($requete->rowCount() === 0) {
    refuser(404, 'Cet article n\'est pas dans le carnet.');
  }
  repondre(200, ['data' => ['id' => $id]]);
}


// ---------- Aiguillage selon la méthode ----------

try {
  $methode = $_SERVER['REQUEST_METHOD'];
  if ($methode === 'GET') {
    lireCarnet();
  } elseif ($methode === 'POST') {
    ajouterAuCarnet();
  } elseif ($methode === 'PUT') {
    modifierNote();
  } elseif ($methode === 'DELETE') {
    retirerDuCarnet();
  } else {
    // L'en-tête Allow indique les méthodes acceptées
    header('Allow: GET, POST, PUT, DELETE');
    refuser(405, 'Méthode non autorisée : utilise GET, POST, PUT ou DELETE.');
  }
} catch (Throwable $erreur) {
  // Problème de base de données ou autre : message neutre,
  // sans détail SQL ni chemin de fichier.
  refuser(500, 'Le carnet est momentanément indisponible.');
}
