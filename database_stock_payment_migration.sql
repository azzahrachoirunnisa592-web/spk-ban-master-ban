USE `Masterban_metro`;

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

INSERT INTO payments (id_order, amount, status, payment_reference)
SELECT
  o.id_order,
  o.total,
  CASE
    WHEN o.status IN ('paid', 'confirmed') THEN 'paid'
    WHEN o.status = 'failed' THEN 'failed'
    ELSE 'pending'
  END,
  o.payment_reference
FROM orders AS o
LEFT JOIN payments AS p ON p.id_order = o.id_order
WHERE p.id_payment IS NULL;
