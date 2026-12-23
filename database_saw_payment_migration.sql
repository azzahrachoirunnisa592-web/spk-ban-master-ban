USE `Masterban_metro`;

-- Jalankan satu kali pada database lama setelah backup dan migrasi primary key.
ALTER TABLE users
  MODIFY COLUMN username VARCHAR(190) NOT NULL;

ALTER TABLE products
  MODIFY COLUMN durability TINYINT UNSIGNED NOT NULL DEFAULT 1,
  MODIFY COLUMN comfort TINYINT UNSIGNED NOT NULL DEFAULT 1,
  MODIFY COLUMN grip TINYINT UNSIGNED NOT NULL DEFAULT 1,
  MODIFY COLUMN stock INT UNSIGNED NOT NULL DEFAULT 0;

ALTER TABLE orders
  MODIFY COLUMN status ENUM('pending', 'paid', 'failed', 'confirmed') NOT NULL DEFAULT 'pending',
  ADD COLUMN payment_method ENUM('qris', 'virtual_account', 'e_wallet') NULL DEFAULT NULL AFTER status,
  ADD COLUMN payment_reference VARCHAR(64) NULL AFTER payment_method,
  ADD COLUMN paid_at DATETIME NULL AFTER payment_reference;

INSERT INTO settings (id_setting, setting_value)
VALUES
  ('saw_weight_price', '0.40'),
  ('saw_weight_type', '0.35'),
  ('saw_weight_size', '0.25')
ON DUPLICATE KEY UPDATE id_setting = VALUES(id_setting);
