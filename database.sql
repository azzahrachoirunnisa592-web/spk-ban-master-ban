CREATE DATABASE IF NOT EXISTS `Masterban_metro`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `Masterban_metro`;

CREATE TABLE IF NOT EXISTS users (
  id_user BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(40) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'member') NOT NULL DEFAULT 'member',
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
  durability TINYINT UNSIGNED NOT NULL,
  comfort TINYINT UNSIGNED NOT NULL,
  grip TINYINT UNSIGNED NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_product),
  KEY ix_products_active_size (is_active, size),
  CONSTRAINT chk_products_durability CHECK (durability BETWEEN 1 AND 5),
  CONSTRAINT chk_products_comfort CHECK (comfort BETWEEN 1 AND 5),
  CONSTRAINT chk_products_grip CHECK (grip BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_items (
  id_catalog_item VARCHAR(32) NOT NULL,
  category ENUM('oil', 'battery') NOT NULL,
  brand VARCHAR(80) NOT NULL,
  name VARCHAR(120) NOT NULL,
  specification VARCHAR(160) NOT NULL,
  price INT UNSIGNED NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_catalog_item),
  KEY ix_catalog_items_category_active (category, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO catalog_items
  (id_catalog_item, category, brand, name, specification, price, stock)
VALUES
  ('OIL-SHELL', 'oil', 'Shell', 'Shell Advance', '4T 10W-40 · 1 liter · Synthetic', 85000, 12),
  ('OIL-MPX', 'oil', 'Honda', 'Oli MPX', '4T 10W-30 · 1 liter · JASO MB', 65000, 18),
  ('OIL-MOTUL', 'oil', 'Motul', 'Motul 10W-40', '4T 10W-40 · 1 liter · Semi Synthetic', 95000, 9),
  ('OIL-YAMALUBE', 'oil', 'Yamaha', 'Oli Yamalube', '4T 10W-40 · 1 liter · Matic', 72000, 15),
  ('BAT-MOTOX', 'battery', 'Motobatt', 'Aki Motobatt', '12V 5Ah · MF · Sepeda motor', 425000, 5),
  ('BAT-GS', 'battery', 'GS Astra', 'Aki GS Astra', '12V 5Ah · MF · Penerangan stabil', 315000, 8),
  ('BAT-YUASA', 'battery', 'Yuasa', 'Aki Yuasa', '12V 5Ah · MF · Kering', 390000, 7);

CREATE TABLE IF NOT EXISTS service_offerings (
  id_service_offering VARCHAR(32) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL,
  price INT UNSIGNED NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_service_offering),
  KEY ix_service_offerings_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  id_setting VARCHAR(60) NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  PRIMARY KEY (id_setting)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id_order BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number VARCHAR(32) NOT NULL,
  id_user BIGINT UNSIGNED NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  product_subtotal INT UNSIGNED NOT NULL,
  installation_total INT UNSIGNED NOT NULL,
  total INT UNSIGNED NOT NULL,
  status ENUM('confirmed') NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_order),
  UNIQUE KEY uq_orders_number (order_number),
  KEY ix_orders_created_at (created_at),
  CONSTRAINT fk_orders_user FOREIGN KEY (id_user) REFERENCES users (id_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id_order_item BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_order BIGINT UNSIGNED NOT NULL,
  id_product VARCHAR(32) NOT NULL,
  product_name VARCHAR(220) NOT NULL,
  size VARCHAR(30) NOT NULL,
  unit_price INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  installation_fee INT UNSIGNED NOT NULL,
  line_total INT UNSIGNED NOT NULL,
  PRIMARY KEY (id_order_item),
  KEY ix_order_items_order (id_order),
  CONSTRAINT fk_order_items_order FOREIGN KEY (id_order) REFERENCES orders (id_order),
  CONSTRAINT fk_order_items_product FOREIGN KEY (id_product) REFERENCES products (id_product)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO products
  (id_product, brand, name, size, type, price, durability, comfort, grip, stock, is_active)
VALUES
  ('MB-001', 'Michelin', 'Pilot Street 2', '80/90-14', 'Tubeless', 368000, 5, 4, 5, 8, 1),
  ('MB-002', 'IRC', 'NR91', '80/90-14', 'Tubeless', 248000, 4, 4, 4, 12, 1),
  ('MB-003', 'FDR', 'City Force', '80/90-14', 'Tubeless', 229000, 3, 4, 4, 6, 1),
  ('MB-004', 'Pirelli', 'Angel Scooter', '90/90-14', 'Tubeless', 415000, 5, 5, 5, 4, 1),
  ('MB-005', 'Aspira', 'Premio Sportivo', '90/90-14', 'Tubeless', 279000, 4, 4, 4, 9, 1),
  ('MB-006', 'IRC', 'NR73', '70/90-14', 'Tube Type', 198000, 4, 3, 3, 7, 1),
  ('MB-007', 'Michelin', 'Pilot Street', '80/90-17', 'Tubeless', 389000, 5, 4, 5, 5, 1),
  ('MB-008', 'FDR', 'Sport XR Evo', '80/90-17', 'Tubeless', 295000, 4, 4, 5, 10, 1),
  ('MB-009', 'IRC', 'NR88', '90/80-17', 'Tubeless', 337000, 4, 4, 5, 3, 1),
  ('MB-010', 'Aspira', 'Premio Sportivo', '90/80-17', 'Tube Type', 246000, 4, 3, 4, 0, 1),
  ('MB-011', 'Pirelli', 'Diablo Rosso Sport', '100/80-17', 'Tubeless', 562000, 5, 4, 5, 2, 1),
  ('MB-012', 'FDR', 'Sport XR Evo', '100/80-17', 'Tubeless', 349000, 4, 4, 5, 6, 1),
  ('MB-013', 'IRC', 'NR73', '90/90-14', 'Tube Type', 218000, 4, 3, 3, 5, 1),
  ('MB-014', 'Michelin', 'Pilot Street 2', '90/80-17', 'Tubeless', 428000, 5, 4, 5, 0, 1)
ON DUPLICATE KEY UPDATE id_product = VALUES(id_product);

INSERT INTO settings (id_setting, setting_value)
VALUES ('installation_fee', '25000')
ON DUPLICATE KEY UPDATE id_setting = VALUES(id_setting);
