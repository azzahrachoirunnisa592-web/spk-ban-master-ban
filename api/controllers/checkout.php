<?php
declare(strict_types=1);

require __DIR__ . '/common.php';

try {
    $db = database();
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') {
        controller_respond(405, ['error' => 'Metode permintaan tidak diizinkan.']);
    }
    controller_require_csrf();
    $user = controller_require_roles($db, ['customer', 'member']);
    $data = controller_request_data();
    $items = $data['items'] ?? null;
    $paymentMethod = (string)($data['paymentMethod'] ?? '');
    if (!is_array($items) || count($items) < 1 || count($items) > 50) {
        controller_respond(422, ['error' => 'Keranjang kosong atau jumlah jenis produk tidak valid.']);
    }
    if (!in_array($paymentMethod, ['qris', 'virtual_account', 'e_wallet'], true)) {
        controller_respond(422, ['error' => 'Metode pembayaran tidak valid.']);
    }

    $quantities = [];
    foreach ($items as $item) {
        if (!is_array($item)) {
            controller_respond(422, ['error' => 'Format keranjang tidak valid.']);
        }
        $code = strtoupper(trim((string)($item['code'] ?? '')));
        $quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);
        if (!preg_match('/^BAN-\d{3,}$/', $code) || $quantity === false ||
            $quantity < 1 || $quantity > 20) {
            controller_respond(422, ['error' => 'Kode produk atau jumlah ban tidak valid.']);
        }
        $quantities[$code] = ($quantities[$code] ?? 0) + $quantity;
        if ($quantities[$code] > 20) {
            controller_respond(422, ['error' => 'Jumlah maksimum adalah 20 ban per jenis.']);
        }
    }
    ksort($quantities, SORT_STRING);

    $customerName = trim((string)($data['customerName'] ?? ''));
    if ($customerName === '') {
        $customerName = $user['name'];
    }
    if (mb_strlen($customerName) > 100) {
        controller_respond(422, ['error' => 'Nama pelanggan maksimal 100 karakter.']);
    }

    $orderItems = [];
    $subtotal = 0;
    $db->beginTransaction();
    try {
        $findProduct = $db->prepare(
            "SELECT id_product AS code, name, size, price, stock FROM products "
            . "WHERE id_product = ? AND id_product LIKE 'BAN-%' AND is_active = 1 FOR UPDATE"
        );
        foreach ($quantities as $code => $quantity) {
            $findProduct->execute([$code]);
            $product = $findProduct->fetch();
            if (!$product) {
                $db->rollBack();
                controller_respond(409, ['error' => 'Salah satu ban tidak aktif atau tidak ditemukan. Muat ulang katalog.']);
            }
            if ((int)$product['stock'] < $quantity) {
                $available = (int)$product['stock'];
                $db->rollBack();
                controller_respond(409, [
                    'error' => 'Stok ' . $code . ' tidak mencukupi. Tersedia ' . $available . '.',
                ]);
            }
            $unitPrice = (int)$product['price'];
            $lineTotal = $unitPrice * $quantity;
            if ($subtotal > 4294967295 - $lineTotal) {
                $db->rollBack();
                controller_respond(422, ['error' => 'Total pesanan melebihi batas transaksi yang didukung.']);
            }
            $subtotal += $lineTotal;
            $orderItems[] = [
                'code' => $product['code'],
                'name' => $product['name'],
                'size' => $product['size'],
                'unitPrice' => $unitPrice,
                'quantity' => $quantity,
                'lineTotal' => $lineTotal,
            ];
        }

        $decrementStock = $db->prepare(
            "UPDATE products SET stock = stock - ? "
            . "WHERE id_product = ? AND stock >= ? AND is_active = 1"
        );
        foreach ($orderItems as $item) {
            $decrementStock->execute([$item['quantity'], $item['code'], $item['quantity']]);
            if ($decrementStock->rowCount() !== 1) {
                $db->rollBack();
                controller_respond(409, ['error' => 'Stok berubah saat checkout. Muat ulang katalog dan coba kembali.']);
            }
        }

        $orderNumber = 'MB' . date('ymdHis') . random_int(100, 999);
        $status = 'pending';
        execute_statement(
            $db,
            'INSERT INTO orders '
            . '(order_number, id_user, customer_name, product_subtotal, installation_total, total, status, payment_method) '
            . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $orderNumber,
                $user['id'],
                $customerName,
                $subtotal,
                0,
                $subtotal,
                $status,
                $paymentMethod,
            ]
        );
        $orderId = (int)$db->lastInsertId();
        execute_statement(
            $db,
            'INSERT INTO payments (id_order, amount, status) VALUES (?, ?, ?)',
            [$orderId, $subtotal, $status]
        );
        $insertItem = $db->prepare(
            'INSERT INTO order_items '
            . '(id_order, id_product, product_name, size, unit_price, quantity, installation_fee, line_total) '
            . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        foreach ($orderItems as $item) {
            $insertItem->execute([
                $orderId,
                $item['code'],
                $item['name'],
                $item['size'],
                $item['unitPrice'],
                $item['quantity'],
                0,
                $item['lineTotal'],
            ]);
        }
        $db->commit();
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }

    $responseItems = array_map(static function (array $item): array {
        return [
            'code' => $item['code'],
            'productName' => $item['name'],
            'size' => $item['size'],
            'unitPrice' => $item['unitPrice'],
            'quantity' => $item['quantity'],
            'lineTotal' => $item['lineTotal'],
        ];
    }, $orderItems);
    controller_respond(201, [
        'order' => [
            'orderNumber' => $orderNumber,
            'customerName' => $customerName,
            'createdAt' => date('Y-m-d H:i:s'),
            'subtotal' => $subtotal,
            'total' => $subtotal,
            'status' => $status,
            'paymentMethod' => $paymentMethod,
            'items' => $responseItems,
        ],
    ]);
} catch (PDOException $error) {
    controller_database_error($error, 'Master Ban checkout controller database error');
}
