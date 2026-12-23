<?php
declare(strict_types=1);

$environment = strtolower(trim((string)(getenv('APP_ENV') ?: '')));
$requestHost = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? '')));
$requestHost = preg_replace('/:\d+$/', '', $requestHost) ?? $requestHost;
$isLocalHost = in_array($requestHost, ['localhost', '127.0.0.1', '::1'], true);
$isLocal = in_array($environment, ['local', 'development'], true) ||
    ($environment === '' && $isLocalHost);

if (!$isLocal && $environment !== 'production') {
    throw new PDOException('Set APP_ENV=local for local CLI use or APP_ENV=production for hosted deployments.');
}

$host = getenv('DB_HOST') ?: (getenv('MASTER_BAN_DB_HOST') ?: null);
$portValue = getenv('DB_PORT') ?: (getenv('MASTER_BAN_DB_PORT') ?: 3306);
$database = getenv('DB_NAME') ?: (getenv('MASTER_BAN_DB_NAME') ?: null);
$username = getenv('DB_USER') ?: (getenv('MASTER_BAN_DB_USER') ?: null);
$port = filter_var($portValue, FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1, 'max_range' => 65535],
]);
if ($port === false) {
    throw new PDOException('DB_PORT must be an integer between 1 and 65535.');
}
$password = getenv('DB_PASS');
if ($password === false) {
    $password = getenv('MASTER_BAN_DB_PASS');
}

if ($isLocal) {
    $host = $host ?: '127.0.0.1';
    $database = $database ?: 'Masterban_metro';
    $username = $username ?: 'root';
    $password = $password === false ? '' : $password;
} elseif (!$host || !$database || !$username || $password === false || $password === '') {
    throw new PDOException('Production requires DB_HOST, DB_NAME, DB_USER, and DB_PASS (or MASTER_BAN_DB_* aliases).');
}

return [
    'host' => $host,
    'port' => $port,
    'database' => $database,
    'username' => $username,
    'password' => $password,
];
