<?php
declare(strict_types=1);

http_response_code(410);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
echo json_encode([
    'error' => 'Endpoint transaksi lama dinonaktifkan. Gunakan controller API khusus untuk SAW, checkout, dan verifikasi pembayaran.',
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
