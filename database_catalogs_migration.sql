USE `Masterban_metro`;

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
