CREATE TABLE IF NOT EXISTS tet_draws (
 user_id TINYINT UNSIGNED PRIMARY KEY,
 shuffle_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 envelopes JSON NOT NULL,
 claim_mode ENUM('fixed','draw') NULL,
 amount INT UNSIGNED NULL,
 CONSTRAINT tet_draws_user_fk FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
