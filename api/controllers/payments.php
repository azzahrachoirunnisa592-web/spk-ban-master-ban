<?php
declare(strict_types=1);

require __DIR__ . '/common.php';

try {
    $db = database();
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') {
        controller_respond(405, ['error' => 'Metode permintaan tidak diizinkan.']);
    }
    controller_require_csrf();
    $user = controller_require_roles($db, ['cashier', 'admin']);
    $data = controller_request_data();
    $orderNumber = trim((string)($data['orderNumber'] ?? ''));
    $status = (string)($data['status'] ?? '');
    if (!preg_match('/^MB\d{12,16}$/', $orderNumber) ||
        !in_array($status, ['paid', 'failed'], true)) {
        controller_respond(422, ['error' => 'Nomor pesanan atau status pembayaran tidak valid.']);
    }

    $db->beginTransaction();
    try {
        $order = execute_statement(
            $db,
            'SELECT id_order, status, total FROM orders WHERE order_number = ? FOR UPDATE',
            [$orderNumber]
        )->fetch();
        if (!$order) {
            $db->rollBack();
            controller_respond(404, ['error' => 'Pesanan tidak ditemukan.']);
        }
        if ($order['status'] !== 'pending') {
            $db->rollBack();
            controller_respond(409, ['error' => 'Pesanan sudah diproses dan tidak dapat diubah.']);
        }

        $payment = execute_statement(
            $db,
            'SELECT amount, status FROM payments WHERE id_order = ? FOR UPDATE',
            [(int)$order['id_order']]
        )->fetch();
        if (!$payment || $payment['status'] !== 'pending' ||
            (int)$payment['amount'] !== (int)$order['total']) {
            $db->rollBack();
            controller_respond(409, ['error' => 'Catatan pembayaran tidak valid atau jumlahnya tidak sesuai pesanan.']);
        }

        $reference = 'SIM-' . bin2hex(random_bytes(8));
        if ($status === 'paid') {
            $orderSql = "UPDATE orders SET status = ?, payment_reference = ?, paid_at = NOW() "
                . "WHERE id_order = ? AND status = 'pending'";
        } else {
            $orderSql = "UPDATE orders SET status = ?, payment_reference = ?, paid_at = NULL "
                . "WHERE id_order = ? AND status = 'pending'";
        }
        $orderUpdate = execute_statement(
            $db,
            $orderSql,
            [$status, $reference, (int)$order['id_order']]
        );
        if ($orderUpdate->rowCount() !== 1) {
            $db->rollBack();
            controller_respond(409, ['error' => 'Status pesanan berubah. Muat ulang riwayat transaksi.']);
        }

        $paymentUpdate = execute_statement(
            $db,
            'UPDATE payments SET status = ?, payment_reference = ?, verified_by = ? '
            . 'WHERE id_order = ? AND status = ?',
            [$status, $reference, $user['id'], (int)$order['id_order'], 'pending']
        );
        if ($paymentUpdate->rowCount() !== 1) {
            $db->rollBack();
            controller_respond(409, ['error' => 'Status pembayaran berubah. Muat ulang riwayat transaksi.']);
        }

        if ($status === 'failed') {
            $items = execute_statement(
                $db,
                'SELECT id_product, quantity FROM order_items '
                . 'WHERE id_order = ? ORDER BY id_order_item FOR UPDATE',
                [(int)$order['id_order']]
            )->fetchAll();
            foreach ($items as $item) {
                $quantity = (int)$item['quantity'];
                $restock = execute_statement(
                    $db,
                    'UPDATE products SET stock = stock + ? WHERE id_product = ? AND stock <= ?',
                    [$quantity, $item['id_product'], 4294967295 - $quantity]
                );
                if ($restock->rowCount() !== 1) {
                    $db->rollBack();
                    controller_respond(409, ['error' => 'Stok gagal dikembalikan; hubungi administrator.']);
                }
            }
        }
        $db->commit();
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }

    controller_respond(200, ['order' => ['orderNumber' => $orderNumber, 'status' => $status]]);
} catch (PDOException $error) {
    controller_database_error($error, 'Master Ban payments controller database error');
}
