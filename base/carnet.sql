-- =========================================================
-- Structure de la base du carnet — Un mouvement par jour
-- À importer dans phpMyAdmin (onglet "Importer" ou "SQL").
--   - en local : dans la base `un_par_jour`
--   - en ligne : dans la base de l'espace (elle existe déjà)
-- =========================================================

-- La table `carnet` : une ligne = un mouvement gardé
CREATE TABLE IF NOT EXISTS carnet (
  -- Numéro unique, donné automatiquement par MySQL (1, 2, 3...)
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,

  -- Titre de l'article Wikipédia (obligatoire)
  titre VARCHAR(255) NOT NULL,

  -- Note personnelle (obligatoire, 500 caractères maximum)
  -- Le PHP refuse déjà une note vide ou trop longue :
  -- la base est une 2e sécurité.
  note VARCHAR(500) NOT NULL,

  -- Date et heure de l'enregistrement, remplies automatiquement
  date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id)
)
-- utf8mb4 : accepte tous les caractères (accents, guillemets « », emojis)
ENGINE = InnoDB
DEFAULT CHARSET = utf8mb4
COLLATE = utf8mb4_unicode_ci;
