<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/database.php';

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

function controller_respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function controller_request_data(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
        controller_respond(400, ['error' => 'Format JSON tidak valid.']);
    }
    return $data;
}

function controller_require_csrf(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || !hash_equals((string)$_SESSION['csrf'], $token)) {
        controller_respond(403, ['error' => 'Sesi keamanan tidak valid. Muat ulang halaman lalu coba kembali.']);
    }
}

function controller_current_user(PDO $db): ?array
{
    $sessionId = $_SESSION['user_id'] ?? ($_SESSION['user']['id'] ?? null);
    if ($sessionId === null) {
        return null;
    }

    $user = execute_statement(
        $db,
        'SELECT id_user AS id, username, display_name, role '
        . 'FROM users WHERE id_user = ? AND is_active = ? LIMIT 1',
        [(int)$sessionId, 1]
    )->fetch();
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

function controller_require_roles(PDO $db, array $roles): array
{
    $user = controller_current_user($db);
    if ($user === null) {
        controller_respond(401, ['error' => 'Sesi login berakhir. Silakan masuk kembali.']);
    }
    if (!in_array($_SESSION['role'] ?? '', $roles, true) ||
        !in_array($user['role'], $roles, true)) {
        controller_respond(403, ['error' => 'Peran akun tidak memiliki akses ke fitur ini.']);
    }
    return $user;
}

function controller_database_error(PDOException $error, string $context): void
{
    error_log($context . ': ' . $error->getMessage());
    controller_respond(500, ['error' => 'Terjadi kesalahan database. Periksa konfigurasi dan log PHP.']);
}
