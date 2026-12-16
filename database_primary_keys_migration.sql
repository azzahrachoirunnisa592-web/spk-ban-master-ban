USE `Masterban_metro`;

-- Jalankan satu kali pada skema lama. Perubahan ini mempertahankan nilai dan data.
ALTER TABLE order_items
  DROP FOREIGN KEY fk_order_items_order,
  DROP FOREIGN KEY fk_order_items_product;

ALTER TABLE orders
  DROP FOREIGN KEY fk_orders_user;

ALTER TABLE users
  CHANGE COLUMN id id_user BIGINT UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE products
  CHANGE COLUMN code id_product VARCHAR(32) NOT NULL;

ALTER TABLE settings
  CHANGE COLUMN setting_key id_setting VARCHAR(60) NOT NULL;

ALTER TABLE orders
  CHANGE COLUMN id id_order BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  CHANGE COLUMN created_by id_user BIGINT UNSIGNED NOT NULL;

ALTER TABLE order_items
  CHANGE COLUMN id id_order_item BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  CHANGE COLUMN order_id id_order BIGINT UNSIGNED NOT NULL,
  CHANGE COLUMN product_code id_product VARCHAR(32) NOT NULL;

SET @catalog_items_migration = IF(
  EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'catalog_items'
      AND column_name = 'code'
  ),
  'ALTER TABLE catalog_items CHANGE COLUMN code id_catalog_item VARCHAR(32) NOT NULL',
  'SELECT 1'
);
PREPARE catalog_items_statement FROM @catalog_items_migration;
EXECUTE catalog_items_statement;
DEALLOCATE PREPARE catalog_items_statement;

SET @service_offerings_migration = IF(
  EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'service_offerings'
      AND column_name = 'code'
  ),
  'ALTER TABLE service_offerings CHANGE COLUMN code id_service_offering VARCHAR(32) NOT NULL',
  'SELECT 1'
);
PREPARE service_offerings_statement FROM @service_offerings_migration;
EXECUTE service_offerings_statement;
DEALLOCATE PREPARE service_offerings_statement;

ALTER TABLE orders
  ADD CONSTRAINT fk_orders_user
    FOREIGN KEY (id_user) REFERENCES users (id_user);

ALTER TABLE order_items
  ADD CONSTRAINT fk_order_items_order
    FOREIGN KEY (id_order) REFERENCES orders (id_order),
  ADD CONSTRAINT fk_order_items_product
    FOREIGN KEY (id_product) REFERENCES products (id_product);
