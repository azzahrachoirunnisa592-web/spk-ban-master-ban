<?php
declare(strict_types=1);

function redirect_to_legacy_page(): void
{
    header('Location: kode_program.html', true, 302);
    exit;
}

function render_public_page(): void
{
    $pagePath = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'kode_program.html';
    $page = file_get_contents($pagePath);
    if ($page === false) {
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Halaman aplikasi tidak dapat dibaca.';
        return;
    }

    $page = preg_replace(
        '/(<head\b[^>]*>)/i',
        "$1\n    <base href=\"../\">",
        $page,
        1,
        $replacementCount
    );
    if ($page === null || $replacementCount !== 1) {
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Struktur halaman aplikasi tidak valid.';
        return;
    }

    header('Content-Type: text/html; charset=utf-8');
    echo $page;
}
