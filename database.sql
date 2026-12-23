CREATE DATABASE IF NOT EXISTS `Masterban_metro`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `Masterban_metro`;

CREATE TABLE IF NOT EXISTS users (
  id_user BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(190) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'technician', 'cashier', 'customer') NOT NULL DEFAULT 'customer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_user),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id_product VARCHAR(32) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  name VARCHAR(120) NOT NULL,
  size VARCHAR(30) NOT NULL,
  type ENUM('Tubeless', 'Tube Type') NOT NULL,
  price INT UNSIGNED NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_product),
  KEY ix_products_active_size (is_active, size)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  id_setting VARCHAR(60) NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  PRIMARY KEY (id_setting)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO settings (id_setting, setting_value)
VALUES
  ('saw_weight_price', '0.40'),
  ('saw_weight_type', '0.35'),
  ('saw_weight_size', '0.25')
ON DUPLICATE KEY UPDATE id_setting = VALUES(id_setting);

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

CREATE TABLE IF NOT EXISTS orders (
  id_order BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number VARCHAR(32) NOT NULL,
  id_user BIGINT UNSIGNED NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  product_subtotal INT UNSIGNED NOT NULL,
  installation_total INT UNSIGNED NOT NULL DEFAULT 0,
  total INT UNSIGNED NOT NULL,
  status ENUM('pending', 'paid', 'failed', 'confirmed') NOT NULL DEFAULT 'pending',
  payment_method ENUM('qris', 'virtual_account', 'e_wallet') NULL DEFAULT NULL,
  payment_reference VARCHAR(64) NULL,
  paid_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_order),
  UNIQUE KEY uq_orders_number (order_number),
  KEY ix_orders_user_created (id_user, created_at),
  KEY ix_orders_status (status),
  CONSTRAINT fk_orders_user FOREIGN KEY (id_user) REFERENCES users (id_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id_payment BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_order BIGINT UNSIGNED NOT NULL,
  amount INT UNSIGNED NOT NULL,
  status ENUM('pending', 'paid', 'failed') NOT NULL DEFAULT 'pending',
  payment_reference VARCHAR(64) NULL,
  verified_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_payment),
  UNIQUE KEY uq_payments_order (id_order),
  KEY ix_payments_status (status),
  CONSTRAINT fk_payments_order FOREIGN KEY (id_order) REFERENCES orders (id_order),
  CONSTRAINT fk_payments_verifier FOREIGN KEY (verified_by) REFERENCES users (id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id_order_item BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_order BIGINT UNSIGNED NOT NULL,
  id_product VARCHAR(32) NOT NULL,
  product_name VARCHAR(220) NOT NULL,
  size VARCHAR(30) NOT NULL,
  unit_price INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  installation_fee INT UNSIGNED NOT NULL DEFAULT 0,
  line_total INT UNSIGNED NOT NULL,
  PRIMARY KEY (id_order_item),
  KEY ix_order_items_order (id_order),
  CONSTRAINT fk_order_items_order FOREIGN KEY (id_order) REFERENCES orders (id_order),
  CONSTRAINT fk_order_items_product FOREIGN KEY (id_product) REFERENCES products (id_product)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
