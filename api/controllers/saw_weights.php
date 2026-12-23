<?php
declare(strict_types=1);

require __DIR__ . '/common.php';

try {
    $db = database();
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') {
        controller_respond(405, ['error' => 'Metode permintaan tidak diizinkan.']);
    }
    controller_require_csrf();
    controller_require_roles($db, ['admin', 'technician']);
    $data = controller_request_data();
    $input = $data['weights'] ?? null;
    if (!is_array($input)) {
        controller_respond(422, ['error' => 'Data bobot tidak valid.']);
    }

    $weights = [];
    foreach (['price', 'type', 'size'] as $criterion) {
        $value = $input[$criterion] ?? null;
        if (!is_numeric($value) || !is_finite((float)$value) || (float)$value < 0 ||
            (float)$value > 1 || abs(round((float)$value, 4) - (float)$value) > 0.00000001) {
            controller_respond(422, ['error' => 'Setiap bobot harus antara 0 dan 1 dengan maksimal empat angka desimal.']);
        }
        $weights[$criterion] = (float)$value;
    }
    if (abs(array_sum($weights) - 1.0) > 0.0001) {
        controller_respond(422, ['error' => 'Jumlah bobot harus mendekati 1.0000 (toleransi 0.0001).']);
    }

    $db->beginTransaction();
    try {
        $setting = $db->prepare(
            'INSERT INTO settings (id_setting, setting_value) VALUES (?, ?) '
            . 'ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        $update = $db->prepare('UPDATE criteria SET weight = ? WHERE criterion_key = ?');
        foreach ([
            'price' => 'saw_weight_price',
            'type' => 'saw_weight_type',
            'size' => 'saw_weight_size',
        ] as $key => $settingKey) {
            $setting->execute([$settingKey, number_format($weights[$key], 4, '.', '')]);
            $update->execute([$weights[$key], $key]);
        }
        $db->commit();
    } catch (PDOException $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }

    $keys = ['saw_weight_price', 'saw_weight_type', 'saw_weight_size'];
    $placeholders = implode(', ', array_fill(0, count($keys), '?'));
    $savedWeights = ['price' => 0.4, 'type' => 0.35, 'size' => 0.25];
    $weightKeys = [
        'saw_weight_price' => 'price',
        'saw_weight_type' => 'type',
        'saw_weight_size' => 'size',
    ];
    foreach (execute_statement(
        $db,
        "SELECT id_setting, setting_value FROM settings WHERE id_setting IN ($placeholders)",
        $keys
    )->fetchAll() as $row) {
        $savedWeights[$weightKeys[$row['id_setting']]] = (float)$row['setting_value'];
    }

    $criteriaResult = execute_statement(
        $db,
        'SELECT id_criterion, code, name, attribute, criterion_key, weight '
        . 'FROM criteria ORDER BY sort_order, id_criterion'
    )->fetchAll();
    $subcriteria = [];
    foreach (execute_statement(
        $db,
        'SELECT id_subcriterion, id_criterion, name, range_description, rating '
        . 'FROM subcriteria ORDER BY id_criterion, id_subcriterion'
    )->fetchAll() as $row) {
        $subcriteria[(int)$row['id_criterion']][] = [
            'id' => (int)$row['id_subcriterion'],
            'name' => $row['name'],
            'rangeDescription' => $row['range_description'],
            'rating' => (float)$row['rating'],
        ];
    }
    $criteria = [];
    foreach ($criteriaResult as $row) {
        $key = $row['criterion_key'];
        $criteria[] = [
            'id' => (int)$row['id_criterion'],
            'code' => $row['code'],
            'name' => $row['name'],
            'attribute' => $row['attribute'],
            'criterionKey' => $key,
            'weight' => $key !== null && isset($savedWeights[$key])
                ? $savedWeights[$key]
                : (float)$row['weight'],
            'subcriteria' => $subcriteria[(int)$row['id_criterion']] ?? [],
        ];
    }
    controller_respond(200, ['criteria' => $criteria, 'weights' => $savedWeights]);
} catch (PDOException $error) {
    controller_database_error($error, 'Master Ban SAW weights controller database error');
}
