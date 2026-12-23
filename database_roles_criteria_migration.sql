USE `Masterban_metro`;

-- Jalankan satu kali setelah backup. Tidak menghapus produk, pesanan, atau akun.
ALTER TABLE users
  MODIFY COLUMN role ENUM('admin', 'member', 'customer', 'technician', 'cashier') NOT NULL DEFAULT 'customer';

UPDATE users SET role = 'customer' WHERE role = 'member';

ALTER TABLE users
  MODIFY COLUMN role ENUM('admin', 'customer', 'technician', 'cashier') NOT NULL DEFAULT 'customer';

CREATE TABLE IF NOT EXISTS criteria (
  id_criterion BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(20) NOT NULL,
  name VARCHAR(100) NOT NULL,
  attribute ENUM('COST', 'BENEFIT') NOT NULL,
  criterion_key VARCHAR(32) NULL,
  weight DECIMAL(6,4) NOT NULL DEFAULT 0,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id_criterion),
  UNIQUE KEY uq_criteria_code (code),
  UNIQUE KEY uq_criteria_key (criterion_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subcriteria (
  id_subcriterion BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_criterion BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  range_description VARCHAR(160) NOT NULL,
  rating DECIMAL(5,2) NOT NULL,
  PRIMARY KEY (id_subcriterion),
  UNIQUE KEY uq_subcriteria_name (id_criterion, name),
  CONSTRAINT fk_subcriteria_criterion FOREIGN KEY (id_criterion) REFERENCES criteria (id_criterion) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO criteria (code, name, attribute, criterion_key, weight, sort_order)
VALUES
  ('C1', 'Harga', 'COST', 'price', 0.4000, 1),
  ('C2', 'Jenis Ban', 'BENEFIT', 'type', 0.3500, 2),
  ('C3', 'Ukuran', 'BENEFIT', 'size', 0.2500, 3)
ON DUPLICATE KEY UPDATE name = VALUES(name), attribute = VALUES(attribute);

INSERT INTO subcriteria (id_criterion, name, range_description, rating)
SELECT id_criterion, 'Tubeless', 'Jenis ban tubeless', 5
FROM criteria WHERE criterion_key = 'type'
ON DUPLICATE KEY UPDATE range_description = VALUES(range_description), rating = VALUES(rating);

INSERT INTO subcriteria (id_criterion, name, range_description, rating)
SELECT id_criterion, 'Tube Type', 'Jenis ban dengan ban dalam', 3
FROM criteria WHERE criterion_key = 'type'
ON DUPLICATE KEY UPDATE range_description = VALUES(range_description), rating = VALUES(rating);

INSERT INTO subcriteria (id_criterion, name, range_description, rating)
SELECT id_criterion, 'Ukuran sesuai pilihan', 'Ukuran sama persis dengan preferensi pada ring terpilih', 5
FROM criteria WHERE criterion_key = 'size'
ON DUPLICATE KEY UPDATE range_description = VALUES(range_description), rating = VALUES(rating);

INSERT INTO subcriteria (id_criterion, name, range_description, rating)
SELECT id_criterion, 'Ukuran lain pada ring sama', 'Ukuran berbeda tetapi tetap pada ring terpilih', 3
FROM criteria WHERE criterion_key = 'size'
ON DUPLICATE KEY UPDATE range_description = VALUES(range_description), rating = VALUES(rating);

INSERT INTO settings (id_setting, setting_value)
VALUES
  ('saw_weight_price', '0.40'),
  ('saw_weight_type', '0.35'),
  ('saw_weight_size', '0.25')
ON DUPLICATE KEY UPDATE id_setting = VALUES(id_setting);
