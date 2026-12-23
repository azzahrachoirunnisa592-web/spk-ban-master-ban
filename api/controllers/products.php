<?php
declare(strict_types=1);

require __DIR__ . '/common.php';

try {
    $db = database();
    $method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

    if ($method === 'GET') {
        $ring = $_GET['ring'] ?? null;
        if ($ring !== null && $ring !== '' &&
            (!is_string($ring) || !in_array($ring, ['12', '13', '14', '17'], true))) {
            controller_respond(422, ['error' => 'Filter ring harus 12, 13, 14, atau 17.']);
        }
        $user = controller_current_user($db);
        $includeInactive = $user !== null && in_array($user['role'], ['admin', 'technician'], true);
        $sql = 'SELECT id_product AS code, brand, name, size, type, price, stock, is_active '
            . "FROM products WHERE id_product LIKE 'BAN-%'";
        $parameters = [];
        if ($ring !== null && $ring !== '') {
            $sql .= ' AND size LIKE ?';
            $parameters[] = '%-' . $ring;
        }
        if (!$includeInactive) {
            $sql .= ' AND is_active = 1';
        }
        $sql .= ' ORDER BY brand, name, id_product';
        $products = [];
        foreach (execute_statement($db, $sql, $parameters)->fetchAll() as $row) {
            preg_match('/-(\d{2})$/', (string)$row['size'], $ringMatch);
            $products[] = [
                'code' => $row['code'],
                'brand' => $row['brand'],
                'name' => $row['name'],
                'size' => $row['size'],
                'ring' => isset($ringMatch[1]) ? (int)$ringMatch[1] : 0,
                'type' => $row['type'],
                'price' => (int)$row['price'],
                'stock' => (int)$row['stock'],
                'active' => (bool)$row['is_active'],
            ];
        }
        controller_respond(200, ['products' => $products]);
    }

    if ($method !== 'POST') {
        controller_respond(405, ['error' => 'Metode permintaan tidak diizinkan.']);
    }
    controller_require_csrf();
    controller_require_roles($db, ['admin', 'technician']);
    $data = controller_request_data();
    $action = (string)($data['action'] ?? '');

    if ($action === 'setActive') {
        $code = strtoupper(trim((string)($data['code'] ?? '')));
        $active = filter_var($data['active'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if (!preg_match('/^BAN-\d{3,}$/', $code) || $active === null) {
            controller_respond(422, ['error' => 'Kode produk atau status aktif tidak valid.']);
        }
        $statement = execute_statement(
            $db,
            "UPDATE products SET is_active = ? WHERE id_product = ? AND id_product LIKE 'BAN-%'",
            [$active ? 1 : 0, $code]
        );
        if ($statement->rowCount() < 1 && !execute_statement(
            $db,
            "SELECT id_product FROM products WHERE id_product = ? AND id_product LIKE 'BAN-%' LIMIT 1",
            [$code]
        )->fetch()) {
            controller_respond(404, ['error' => 'Produk tidak ditemukan.']);
        }
    } elseif (in_array($action, ['create', 'update'], true)) {
        $product = $data['product'] ?? null;
        if (!is_array($product)) {
            controller_respond(422, ['error' => 'Data produk tidak valid.']);
        }
        $brand = trim((string)($product['brand'] ?? ''));
        $name = trim((string)($product['name'] ?? ''));
        $size = strtoupper(trim((string)($product['size'] ?? '')));
        $type = (string)($product['type'] ?? '');
        $price = filter_var($product['price'] ?? null, FILTER_VALIDATE_INT);
        $stockProvided = array_key_exists('stock', $product);
        $stock = $stockProvided ? filter_var($product['stock'], FILTER_VALIDATE_INT) : null;
        if ($brand === '' || mb_strlen($brand) > 80 || $name === '' || mb_strlen($name) > 120 ||
            !preg_match('/^\d{2,3}\/\d{2,3}-\d{2}$/', $size) ||
            !in_array((int)substr($size, -2), [12, 13, 14, 17], true) ||
            !in_array($type, ['Tubeless', 'Tube Type'], true) || $price === false || $price < 1) {
            controller_respond(422, ['error' => 'Merek, nama, ukuran ring 12/13/14/17, jenis, atau harga tidak valid.']);
        }
        if ($stockProvided && ($stock === false || $stock < 0 || $stock > 4294967295)) {
            controller_respond(422, ['error' => 'Stok harus berupa bilangan bulat antara 0 dan 4294967295.']);
        }

        if ($action === 'create') {
            $last = (int)execute_statement(
                $db,
                "SELECT MAX(CAST(SUBSTRING(id_product, 5) AS UNSIGNED)) "
                . "FROM products WHERE id_product LIKE 'BAN-%'"
            )->fetchColumn();
            $code = 'BAN-' . str_pad((string)($last + 1), 3, '0', STR_PAD_LEFT);
            try {
                execute_statement(
                    $db,
                    'INSERT INTO products (id_product, brand, name, size, type, price, stock, is_active) '
                    . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [$code, $brand, $name, $size, $type, $price, $stock ?? 0, 1]
                );
            } catch (PDOException $error) {
                if (is_duplicate_key($error)) {
                    controller_respond(409, ['error' => 'Kode produk sudah digunakan. Muat ulang lalu coba lagi.']);
                }
                throw $error;
            }
        } else {
            $code = strtoupper(trim((string)($product['code'] ?? '')));
            if (!preg_match('/^BAN-\d{3,}$/', $code)) {
                controller_respond(422, ['error' => 'Kode produk tidak valid.']);
            }
            if ($stockProvided) {
                $statement = execute_statement(
                    $db,
                    "UPDATE products SET brand = ?, name = ?, size = ?, type = ?, price = ?, stock = ? "
                    . "WHERE id_product = ? AND id_product LIKE 'BAN-%'",
                    [$brand, $name, $size, $type, $price, $stock, $code]
                );
            } else {
                $statement = execute_statement(
                    $db,
                    "UPDATE products SET brand = ?, name = ?, size = ?, type = ?, price = ? "
                    . "WHERE id_product = ? AND id_product LIKE 'BAN-%'",
                    [$brand, $name, $size, $type, $price, $code]
                );
            }
            if ($statement->rowCount() < 1 && !execute_statement(
                $db,
                "SELECT id_product FROM products WHERE id_product = ? AND id_product LIKE 'BAN-%' LIMIT 1",
                [$code]
            )->fetch()) {
                controller_respond(404, ['error' => 'Produk tidak ditemukan.']);
            }
        }
    } else {
        controller_respond(422, ['error' => 'Aksi produk tidak dikenal.']);
    }

    $products = [];
    foreach (execute_statement(
        $db,
        "SELECT id_product AS code, brand, name, size, type, price, stock, is_active "
        . "FROM products WHERE id_product LIKE 'BAN-%' ORDER BY brand, name, id_product"
    )->fetchAll() as $row) {
        preg_match('/-(\d{2})$/', (string)$row['size'], $ringMatch);
        $products[] = [
            'code' => $row['code'],
            'brand' => $row['brand'],
            'name' => $row['name'],
            'size' => $row['size'],
            'ring' => isset($ringMatch[1]) ? (int)$ringMatch[1] : 0,
            'type' => $row['type'],
            'price' => (int)$row['price'],
            'stock' => (int)$row['stock'],
            'active' => (bool)$row['is_active'],
        ];
    }
    controller_respond(200, ['products' => $products]);
} catch (PDOException $error) {
    controller_database_error($error, 'Master Ban products controller database error');
}
