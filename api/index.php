<?php
declare(strict_types=1);

require __DIR__ . '/database.php';

date_default_timezone_set('Asia/Jakarta');
ini_set('display_errors', '0');
ini_set('log_errors', '1');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

session_name('MASTER_BAN_SESSION');
$productionEnvironment = strtolower((string)(getenv('APP_ENV') ?: '')) === 'production';
session_set_cookie_params([
    'httponly' => true,
    'secure' => $productionEnvironment || (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    'samesite' => 'Lax',
    'path' => '/',
]);
session_start();
if (!isset($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

function respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function request_data(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
        respond(400, ['error' => 'Format JSON tidak valid.']);
    }
    return $data;
}

function require_csrf(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || !hash_equals((string)$_SESSION['csrf'], $token)) {
        respond(403, ['error' => 'Sesi keamanan tidak valid. Muat ulang halaman lalu coba kembali.']);
    }
}

function public_user(array $user): array
{
    return [
        'username' => $user['username'],
        'name' => $user['name'],
        'role' => $user['role'],
    ];
}

function current_user(PDO $db): ?array
{
    $sessionId = $_SESSION['user_id'] ?? ($_SESSION['user']['id'] ?? null);
    if ($sessionId === null) {
        return null;
    }

    $statement = execute_statement(
        $db,
        'SELECT id_user AS id, username, display_name, role '
        . 'FROM users WHERE id_user = ? AND is_active = ? LIMIT 1',
        [(int)$sessionId, 1]
    );
    $user = $statement->fetch();
    if (!$user) {
        unset($_SESSION['user'], $_SESSION['user_id'], $_SESSION['role']);
        return null;
    }

    $role = $user['role'] === 'member' ? 'customer' : $user['role'];
    $_SESSION['user'] = [
        'id' => (int)$user['id'],
        'username' => $user['username'],
        'name' => $user['display_name'],
        'role' => $role,
    ];
    $_SESSION['user_id'] = (int)$user['id'];
    $_SESSION['role'] = $role;
    return $_SESSION['user'];
}

function require_user(PDO $db): array
{
    $user = current_user($db);
    if ($user === null) {
        respond(401, ['error' => 'Sesi login berakhir. Silakan masuk kembali.']);
    }
    return $user;
}

function require_roles(PDO $db, array $roles): array
{
    $user = require_user($db);
    if (!isset($_SESSION['role']) || !in_array($_SESSION['role'], $roles, true) ||
        !in_array($user['role'], $roles, true)) {
        respond(403, ['error' => 'Peran akun tidak memiliki akses ke fitur ini.']);
    }
    return $user;
}

function require_admin(PDO $db): array
{
    return require_roles($db, ['admin']);
}

function read_weights(PDO $db): array
{
    $settingKeys = ['saw_weight_price', 'saw_weight_type', 'saw_weight_size'];
    $placeholders = implode(', ', array_fill(0, count($settingKeys), '?'));
    $result = execute_statement(
        $db,
        "SELECT id_setting, setting_value FROM settings WHERE id_setting IN ($placeholders)",
        $settingKeys
    );
    $weights = ['price' => 0.4, 'type' => 0.35, 'size' => 0.25];
    $keys = [
        'saw_weight_price' => 'price',
        'saw_weight_type' => 'type',
        'saw_weight_size' => 'size',
    ];
    foreach ($result->fetchAll() as $row) {
        $weights[$keys[$row['id_setting']]] = (float)$row['setting_value'];
    }
    return $weights;
}

function normalize_weight_payload(array $data): array
{
    $input = $data['weights'] ?? null;
    if (!is_array($input)) {
        respond(422, ['error' => 'Data bobot tidak valid.']);
    }
    $weights = [];
    foreach (['price', 'type', 'size'] as $criterion) {
        $value = $input[$criterion] ?? null;
        if (!is_numeric($value) || !is_finite((float)$value) || (float)$value < 0 ||
            (float)$value > 1 || abs(round((float)$value, 2) - (float)$value) > 0.00000001) {
            respond(422, ['error' => 'Setiap bobot harus antara 0 dan 1 dengan maksimal dua angka desimal.']);
        }
        $weights[$criterion] = (float)$value;
    }
    if (abs(array_sum($weights) - 1.0) > 0.000001) {
        respond(422, ['error' => 'Jumlah bobot harus tepat 1 (100%).']);
    }
    return $weights;
}

function criteria_response(PDO $db): array
{
    $weights = read_weights($db);
    $criteriaResult = execute_statement(
        $db,
        'SELECT id_criterion, code, name, attribute, criterion_key, weight '
        . 'FROM criteria ORDER BY sort_order, id_criterion'
    );
    $subResult = execute_statement(
        $db,
        'SELECT id_subcriterion, id_criterion, name, range_description, rating '
        . 'FROM subcriteria ORDER BY id_criterion, id_subcriterion'
    );
    $subcriteria = [];
    foreach ($subResult->fetchAll() as $row) {
        $subcriteria[(int)$row['id_criterion']][] = [
            'id' => (int)$row['id_subcriterion'],
            'name' => $row['name'],
            'rangeDescription' => $row['range_description'],
            'rating' => (float)$row['rating'],
        ];
    }
    $criteria = [];
    foreach ($criteriaResult->fetchAll() as $row) {
        $key = $row['criterion_key'];
        $criteria[] = [
            'id' => (int)$row['id_criterion'],
            'code' => $row['code'],
            'name' => $row['name'],
            'attribute' => $row['attribute'],
            'criterionKey' => $key,
            'weight' => $key !== null && isset($weights[$key]) ? $weights[$key] : (float)$row['weight'],
            'subcriteria' => $subcriteria[(int)$row['id_criterion']] ?? [],
        ];
    }
    return ['criteria' => $criteria, 'weights' => $weights];
}

function update_criteria_weights(PDO $db, array $weights): void
{
    $setting = $db->prepare(
        'INSERT INTO settings (id_setting, setting_value) VALUES (?, ?) '
        . 'ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
    );
    $update = $db->prepare('UPDATE criteria SET weight = ? WHERE criterion_key = ?');
    $db->beginTransaction();
    try {
        foreach ([
            'price' => 'saw_weight_price',
            'type' => 'saw_weight_type',
            'size' => 'saw_weight_size',
        ] as $key => $settingKey) {
            $encoded = number_format($weights[$key], 2, '.', '');
            $setting->execute([$settingKey, $encoded]);
            $update->execute([$weights[$key], $key]);
        }
        $db->commit();
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }
}

function product_response(PDO $db): array
{
    $user = current_user($db);
    $includeInactive = $user !== null && in_array($user['role'], ['admin', 'technician'], true);
    $sql = 'SELECT id_product AS code, brand, name, size, type, price, stock, is_active '
        . "FROM products WHERE id_product LIKE 'BAN-%'";
    if (!$includeInactive) {
        $sql .= ' AND is_active = 1';
    }
    $sql .= ' ORDER BY brand, name, id_product';
    $result = execute_statement($db, $sql);
    $products = [];
    foreach ($result->fetchAll() as $row) {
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
    return ['products' => $products];
}

function orders_response(PDO $db): array
{
    $user = require_roles($db, ['customer', 'member', 'cashier', 'admin']);
    if (in_array($user['role'], ['admin', 'cashier'], true)) {
        $ordersResult = execute_statement(
            $db,
            'SELECT id_order, order_number, customer_name, product_subtotal, total, status, payment_method, created_at '
            . 'FROM orders ORDER BY id_order DESC LIMIT 100'
        );
    } else {
        $ordersResult = execute_statement(
            $db,
            'SELECT id_order, order_number, customer_name, product_subtotal, total, status, payment_method, created_at '
            . 'FROM orders WHERE id_user = ? ORDER BY id_order DESC LIMIT 100',
            [$user['id']]
        );
    }

    $itemStatement = $db->prepare(
        'SELECT id_product AS code, product_name, size, unit_price, quantity, line_total '
        . 'FROM order_items WHERE id_order = ? ORDER BY id_order_item'
    );
    $orders = [];
    foreach ($ordersResult->fetchAll() as $row) {
        $itemStatement->execute([(int)$row['id_order']]);
        $items = [];
        foreach ($itemStatement->fetchAll() as $item) {
            $items[] = [
                'code' => $item['code'],
                'productName' => $item['product_name'],
                'size' => $item['size'],
                'unitPrice' => (int)$item['unit_price'],
                'quantity' => (int)$item['quantity'],
                'lineTotal' => (int)$item['line_total'],
            ];
        }
        $orders[] = [
            'orderNumber' => $row['order_number'],
            'customerName' => $row['customer_name'],
            'subtotal' => (int)$row['product_subtotal'],
            'total' => (int)$row['total'],
            'status' => $row['status'],
            'paymentMethod' => $row['payment_method'],
            'createdAt' => $row['created_at'],
            'isCashierView' => in_array($user['role'], ['admin', 'cashier'], true),
            'items' => $items,
        ];
    }
    return ['orders' => $orders];
}

function route_request(PDO $db, string $route, string $method): void
{
    if ($method === 'POST' && in_array($route, ['saw-weights', 'orders', 'payment'], true)) {
        respond(410, ['error' => 'Endpoint ini sudah dipindahkan ke controller transaksi yang aman.']);
    }

    if ($route === 'me' && $method === 'GET') {
        $user = current_user($db);
        respond(200, [
            'user' => $user === null ? null : public_user($user),
            'csrf' => $_SESSION['csrf'],
        ]);
    }

    if ($route === 'login' && $method === 'POST') {
        require_csrf();
        $data = request_data();
        $username = trim((string)($data['username'] ?? ''));
        $password = (string)($data['password'] ?? '');
        if ($username === '' || strlen($username) > 190 || strlen($password) > 72) {
            respond(422, ['error' => 'Masukkan email/username dan password yang valid.']);
        }
        if (filter_var($username, FILTER_VALIDATE_EMAIL)) {
            $username = strtolower($username);
        }
        $user = execute_statement(
            $db,
            'SELECT id_user AS id, username, display_name, password_hash, role '
            . 'FROM users WHERE username = ? AND is_active = ? LIMIT 1',
            [$username, 1]
        )->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) {
            respond(401, ['error' => 'Email/username atau kata sandi tidak sesuai.']);
        }

        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $role = $user['role'] === 'member' ? 'customer' : $user['role'];
        $_SESSION['user'] = [
            'id' => (int)$user['id'],
            'username' => $user['username'],
            'name' => $user['display_name'],
            'role' => $role,
        ];
        $_SESSION['user_id'] = (int)$user['id'];
        $_SESSION['role'] = $role;
        respond(200, ['user' => public_user($_SESSION['user']), 'csrf' => $_SESSION['csrf']]);
    }

    if ($route === 'register' && $method === 'POST') {
        require_csrf();
        $data = request_data();
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $displayName = trim((string)($data['name'] ?? ''));
        $password = (string)($data['password'] ?? '');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 ||
            $displayName === '' || mb_strlen($displayName) > 100 ||
            strlen($password) < 10 || strlen($password) > 72) {
            respond(422, ['error' => 'Email atau nama tidak valid. Password harus 10–72 byte.']);
        }
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        $role = 'customer';
        try {
            execute_statement(
                $db,
                'INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)',
                [$email, $displayName, $passwordHash, $role]
            );
        } catch (PDOException $error) {
            if (is_duplicate_key($error)) {
                respond(409, ['error' => 'Email sudah terdaftar. Silakan login atau gunakan email lain.']);
            }
            throw $error;
        }

        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $_SESSION['user'] = [
            'id' => (int)$db->lastInsertId(),
            'username' => $email,
            'name' => $displayName,
            'role' => $role,
        ];
        $_SESSION['user_id'] = $_SESSION['user']['id'];
        $_SESSION['role'] = $role;
        respond(201, ['user' => public_user($_SESSION['user']), 'csrf' => $_SESSION['csrf']]);
    }

    if ($route === 'logout' && $method === 'POST') {
        require_csrf();
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        respond(200, ['ok' => true, 'csrf' => $_SESSION['csrf']]);
    }

    if ($route === 'products' && $method === 'GET') {
        respond(200, product_response($db));
    }

    if ($route === 'products' && $method === 'POST') {
        require_roles($db, ['admin', 'technician']);
        require_csrf();
        $data = request_data();
        $action = (string)($data['action'] ?? '');
        if ($action === 'setActive') {
            $code = strtoupper(trim((string)($data['code'] ?? '')));
            $active = filter_var($data['active'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if (!preg_match('/^BAN-\d{3,}$/', $code) || $active === null) {
                respond(422, ['error' => 'Kode produk atau status aktif tidak valid.']);
            }
            $statement = execute_statement(
                $db,
                "UPDATE products SET is_active = ? WHERE id_product = ? AND id_product LIKE 'BAN-%'",
                [$active ? 1 : 0, $code]
            );
            if ($statement->rowCount() < 1) {
                $exists = execute_statement(
                    $db,
                    "SELECT id_product FROM products WHERE id_product = ? AND id_product LIKE 'BAN-%' LIMIT 1",
                    [$code]
                )->fetch();
                if (!$exists) {
                    respond(404, ['error' => 'Produk tidak ditemukan.']);
                }
            }
        } elseif (in_array($action, ['create', 'update'], true)) {
            $product = $data['product'] ?? null;
            if (!is_array($product)) {
                respond(422, ['error' => 'Data produk tidak valid.']);
            }
            $brand = trim((string)($product['brand'] ?? ''));
            $name = trim((string)($product['name'] ?? ''));
            $size = strtoupper(trim((string)($product['size'] ?? '')));
            $type = (string)($product['type'] ?? '');
            $price = filter_var($product['price'] ?? null, FILTER_VALIDATE_INT);
            if ($brand === '' || mb_strlen($brand) > 80 || $name === '' || mb_strlen($name) > 120 ||
                !preg_match('/^\d{2,3}\/\d{2,3}-\d{2}$/', $size) ||
                !in_array((int)substr($size, -2), [12, 13, 14, 17], true) ||
                !in_array($type, ['Tubeless', 'Tube Type'], true) || $price === false || $price < 1) {
                respond(422, ['error' => 'Merek, nama, ukuran ring 12/13/14/17, jenis, atau harga tidak valid.']);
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
                        'INSERT INTO products (id_product, brand, name, size, type, price, is_active) '
                        . 'VALUES (?, ?, ?, ?, ?, ?, ?)',
                        [$code, $brand, $name, $size, $type, $price, 1]
                    );
                } catch (PDOException $error) {
                    if (is_duplicate_key($error)) {
                        respond(409, ['error' => 'Kode produk sudah digunakan. Muat ulang lalu coba lagi.']);
                    }
                    throw $error;
                }
            } else {
                $code = strtoupper(trim((string)($product['code'] ?? '')));
                if (!preg_match('/^BAN-\d{3,}$/', $code)) {
                    respond(422, ['error' => 'Kode produk tidak valid.']);
                }
                $statement = execute_statement(
                    $db,
                    "UPDATE products SET brand = ?, name = ?, size = ?, type = ?, price = ? "
                    . "WHERE id_product = ? AND id_product LIKE 'BAN-%'",
                    [$brand, $name, $size, $type, $price, $code]
                );
                if ($statement->rowCount() < 1) {
                    $exists = execute_statement(
                        $db,
                        "SELECT id_product FROM products WHERE id_product = ? AND id_product LIKE 'BAN-%' LIMIT 1",
                        [$code]
                    )->fetch();
                    if (!$exists) {
                        respond(404, ['error' => 'Produk tidak ditemukan.']);
                    }
                }
            }
        } else {
            respond(422, ['error' => 'Aksi produk tidak dikenal.']);
        }
        respond(200, product_response($db));
    }

    if ($route === 'criteria' && $method === 'GET') {
        require_user($db);
        respond(200, criteria_response($db));
    }

    if ($route === 'criteria' && $method === 'POST') {
        require_roles($db, ['admin', 'technician']);
        require_csrf();
        $data = request_data();
        $action = (string)($data['action'] ?? '');
        if ($action === 'addCriterion') {
            $criterion = $data['criterion'] ?? [];
            $code = strtoupper(trim((string)($criterion['code'] ?? '')));
            $name = trim((string)($criterion['name'] ?? ''));
            $attribute = (string)($criterion['attribute'] ?? '');
            if (!preg_match('/^C[1-9]\d?$/', $code) || $name === '' || mb_strlen($name) > 100 ||
                !in_array($attribute, ['COST', 'BENEFIT'], true)) {
                respond(422, ['error' => 'Kode, nama, atau atribut kriteria tidak valid.']);
            }
            $sortOrder = (int)execute_statement(
                $db,
                'SELECT COALESCE(MAX(sort_order), 0) + 1 FROM criteria'
            )->fetchColumn();
            try {
                execute_statement(
                    $db,
                    'INSERT INTO criteria (code, name, attribute, criterion_key, weight, sort_order) '
                    . 'VALUES (?, ?, ?, ?, ?, ?)',
                    [$code, $name, $attribute, null, 0.0, $sortOrder]
                );
            } catch (PDOException $error) {
                if (is_duplicate_key($error)) {
                    respond(409, ['error' => 'Kode kriteria sudah digunakan.']);
                }
                throw $error;
            }
        } elseif (in_array($action, ['addSubcriterion', 'updateSubcriterion'], true)) {
            $sub = $data['subcriterion'] ?? [];
            $id = filter_var($sub['id'] ?? null, FILTER_VALIDATE_INT);
            $parentCode = strtoupper(trim((string)($sub['criterionCode'] ?? '')));
            $name = trim((string)($sub['name'] ?? ''));
            $range = trim((string)($sub['rangeDescription'] ?? ''));
            $rating = $sub['rating'] ?? null;
            if (($action === 'updateSubcriterion' && ($id === false || $id < 1)) ||
                $name === '' || mb_strlen($name) > 100 || $range === '' || mb_strlen($range) > 160 ||
                !is_numeric($rating) || !is_finite((float)$rating) || (float)$rating < 0 || (float)$rating > 5) {
                respond(422, ['error' => 'ID, nama, keterangan, atau rating sub-kriteria tidak valid.']);
            }
            $parentRow = execute_statement(
                $db,
                'SELECT id_criterion FROM criteria WHERE code = ? LIMIT 1',
                [$parentCode]
            )->fetch();
            if (!$parentRow) {
                respond(422, ['error' => 'Kriteria induk tidak ditemukan.']);
            }
            try {
                if ($action === 'addSubcriterion') {
                    execute_statement(
                        $db,
                        'INSERT INTO subcriteria (id_criterion, name, range_description, rating) VALUES (?, ?, ?, ?)',
                        [(int)$parentRow['id_criterion'], $name, $range, (float)$rating]
                    );
                } else {
                    $updated = execute_statement(
                        $db,
                        'UPDATE subcriteria SET id_criterion = ?, name = ?, range_description = ?, rating = ? '
                        . 'WHERE id_subcriterion = ?',
                        [(int)$parentRow['id_criterion'], $name, $range, (float)$rating, (int)$id]
                    );
                    if ($updated->rowCount() < 1 && !execute_statement(
                        $db,
                        'SELECT id_subcriterion FROM subcriteria WHERE id_subcriterion = ? LIMIT 1',
                        [(int)$id]
                    )->fetch()) {
                        respond(404, ['error' => 'Sub-kriteria tidak ditemukan.']);
                    }
                }
            } catch (PDOException $error) {
                if (is_duplicate_key($error)) {
                    respond(409, ['error' => 'Nama sub-kriteria sudah digunakan untuk kriteria tersebut.']);
                }
                throw $error;
            }
        } elseif (in_array($action, ['deleteCriterion', 'deleteSubcriterion'], true)) {
            $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
            if ($id === false || $id < 1) {
                respond(422, ['error' => 'ID konfigurasi tidak valid.']);
            }
            if ($action === 'deleteSubcriterion') {
                $statement = execute_statement(
                    $db,
                    'DELETE FROM subcriteria WHERE id_subcriterion = ?',
                    [$id]
                );
            } else {
                $statement = execute_statement(
                    $db,
                    'DELETE FROM criteria WHERE id_criterion = ? AND criterion_key IS NULL',
                    [$id]
                );
            }
            if ($statement->rowCount() !== 1) {
                respond(404, ['error' => 'Konfigurasi tidak ditemukan atau merupakan kriteria inti.']);
            }
        } else {
            respond(422, ['error' => 'Aksi kriteria tidak dikenal.']);
        }
        respond(200, criteria_response($db));
    }

    if ($route === 'saw-weights' && $method === 'GET') {
        require_user($db);
        respond(200, ['weights' => read_weights($db)]);
    }

    if ($route === 'saw-weights' && $method === 'POST') {
        require_roles($db, ['admin', 'technician']);
        require_csrf();
        $weights = normalize_weight_payload(request_data());
        update_criteria_weights($db, $weights);
        respond(200, criteria_response($db));
    }

    if ($route === 'staff' && $method === 'GET') {
        require_admin($db);
        $result = execute_statement(
            $db,
            'SELECT id_user, username, display_name, role, is_active FROM users '
            . 'WHERE role IN (?, ?, ?) ORDER BY display_name, id_user',
            ['admin', 'technician', 'cashier']
        );
        $users = [];
        foreach ($result->fetchAll() as $row) {
            $users[] = [
                'id' => (int)$row['id_user'],
                'username' => $row['username'],
                'name' => $row['display_name'],
                'role' => $row['role'],
                'active' => (bool)$row['is_active'],
            ];
        }
        respond(200, ['users' => $users]);
    }

    if ($route === 'staff' && $method === 'POST') {
        require_admin($db);
        require_csrf();
        $data = request_data();
        $username = trim((string)($data['username'] ?? ''));
        $name = trim((string)($data['name'] ?? ''));
        $password = (string)($data['password'] ?? '');
        $role = (string)($data['role'] ?? '');
        if ($username === '' || strlen($username) > 190 || $name === '' || mb_strlen($name) > 100 ||
            strlen($password) < 10 || strlen($password) > 72 ||
            !in_array($role, ['technician', 'cashier'], true)) {
            respond(422, ['error' => 'Username, nama, kata sandi minimal 10 karakter, atau peran tidak valid.']);
        }
        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            execute_statement(
                $db,
                'INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)',
                [$username, $name, $hash, $role]
            );
        } catch (PDOException $error) {
            if (is_duplicate_key($error)) {
                respond(409, ['error' => 'Username sudah digunakan.']);
            }
            throw $error;
        }
        respond(201, ['ok' => true]);
    }

    if ($route === 'orders' && $method === 'GET') {
        respond(200, orders_response($db));
    }

    if ($route === 'orders' && $method === 'POST') {
        $user = require_roles($db, ['customer', 'member']);
        require_csrf();
        $data = request_data();
        $items = $data['items'] ?? null;
        $paymentMethod = (string)($data['paymentMethod'] ?? '');
        if (!is_array($items) || count($items) < 1 || count($items) > 50) {
            respond(422, ['error' => 'Keranjang kosong atau jumlah jenis produk tidak valid.']);
        }
        if (!in_array($paymentMethod, ['qris', 'virtual_account', 'e_wallet'], true)) {
            respond(422, ['error' => 'Metode pembayaran tidak valid.']);
        }
        $quantities = [];
        foreach ($items as $item) {
            if (!is_array($item)) {
                respond(422, ['error' => 'Format keranjang tidak valid.']);
            }
            $code = strtoupper(trim((string)($item['code'] ?? '')));
            $quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);
            if (!preg_match('/^BAN-\d{3,}$/', $code) || $quantity === false || $quantity < 1 || $quantity > 20) {
                respond(422, ['error' => 'Kode produk atau jumlah ban tidak valid.']);
            }
            $quantities[$code] = ($quantities[$code] ?? 0) + $quantity;
            if ($quantities[$code] > 20) {
                respond(422, ['error' => 'Jumlah maksimum adalah 20 ban per jenis.']);
            }
        }
        $customerName = trim((string)($data['customerName'] ?? ''));
        if ($customerName === '') {
            $customerName = $user['name'];
        }
        if (mb_strlen($customerName) > 100) {
            respond(422, ['error' => 'Nama pelanggan maksimal 100 karakter.']);
        }

        $orderItems = [];
        $subtotal = 0;
        $db->beginTransaction();
        try {
            $findProduct = $db->prepare(
                "SELECT id_product AS code, brand, name, size, price FROM products "
                . "WHERE id_product = ? AND id_product LIKE 'BAN-%' AND is_active = 1 FOR UPDATE"
            );
            foreach ($quantities as $code => $quantity) {
                $findProduct->execute([$code]);
                $product = $findProduct->fetch();
                if (!$product) {
                    $db->rollBack();
                    respond(409, ['error' => 'Salah satu ban tidak aktif atau tidak ditemukan. Muat ulang katalog.']);
                }
                $unitPrice = (int)$product['price'];
                $lineTotal = $unitPrice * $quantity;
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
            $orderNumber = 'MB' . date('ymdHis') . random_int(100, 999);
            $status = 'pending';
            $installationTotal = 0;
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
                    $installationTotal,
                    $subtotal,
                    $status,
                    $paymentMethod,
                ]
            );
            $orderId = (int)$db->lastInsertId();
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
        respond(201, [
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
    }

    if ($route === 'payment' && $method === 'POST') {
        $user = require_roles($db, ['customer', 'member', 'cashier', 'admin']);
        require_csrf();
        $data = request_data();
        $orderNumber = trim((string)($data['orderNumber'] ?? ''));
        $status = (string)($data['status'] ?? '');
        if (!preg_match('/^MB\d{12,16}$/', $orderNumber) ||
            !in_array($status, ['paid', 'failed'], true)) {
            respond(422, ['error' => 'Nomor pesanan atau status pembayaran tidak valid.']);
        }
        $db->beginTransaction();
        try {
            if (in_array($user['role'], ['admin', 'cashier'], true)) {
                $statement = execute_statement(
                    $db,
                    'SELECT id_order, status FROM orders WHERE order_number = ? FOR UPDATE',
                    [$orderNumber]
                );
            } else {
                $statement = execute_statement(
                    $db,
                    'SELECT id_order, status FROM orders WHERE order_number = ? AND id_user = ? FOR UPDATE',
                    [$orderNumber, $user['id']]
                );
            }
            $order = $statement->fetch();
            if (!$order) {
                $db->rollBack();
                respond(404, ['error' => 'Pesanan tidak ditemukan.']);
            }
            if ($order['status'] !== 'pending') {
                $db->rollBack();
                respond(409, ['error' => 'Pesanan sudah diproses dan tidak dapat diubah.']);
            }
            $reference = 'SIM-' . bin2hex(random_bytes(8));
            if ($status === 'paid') {
                $updateSql = "UPDATE orders SET status = ?, payment_reference = ?, paid_at = NOW() "
                    . "WHERE id_order = ? AND status = 'pending'";
            } else {
                $updateSql = "UPDATE orders SET status = ?, payment_reference = ?, paid_at = NULL "
                    . "WHERE id_order = ? AND status = 'pending'";
            }
            $update = execute_statement(
                $db,
                $updateSql,
                [$status, $reference, (int)$order['id_order']]
            );
            if ($update->rowCount() !== 1) {
                $db->rollBack();
                respond(409, ['error' => 'Status pesanan berubah. Muat ulang riwayat transaksi.']);
            }
            $db->commit();
        } catch (PDOException $error) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            throw $error;
        }
        respond(200, ['order' => ['orderNumber' => $orderNumber, 'status' => $status]]);
    }

    respond(404, ['error' => 'Endpoint tidak ditemukan.']);
}

try {
    $db = database();
    $route = (string)($_GET['route'] ?? '');
    $method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    route_request($db, $route, $method);
} catch (PDOException $error) {
    error_log('Master Ban API database error: ' . $error->getMessage());
    respond(500, ['error' => 'Terjadi kesalahan database. Periksa konfigurasi dan log PHP.']);
}
