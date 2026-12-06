CREATE TABLE IF NOT EXISTS shared_books (
 book_id VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 content MEDIUMTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
 updated_by TINYINT UNSIGNED NULL,
 updated_at TIMESTAMP NULL DEFAULT NULL,
 CONSTRAINT shared_books_user FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB;
INSERT IGNORE INTO shared_books (book_id) VALUES ('art'),('diary'),('album'),('voice');
