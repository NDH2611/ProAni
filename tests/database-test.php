<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require_once __DIR__ . '/../api/core/database.php';
try {
    $pdo = database();
    $db = $pdo->query('SELECT DATABASE()')->fetchColumn();
    $account = $pdo->query('SELECT CURRENT_USER()')->fetchColumn();
    $stmt = $pdo->prepare('SELECT ?');
    $stmt->execute(['prepared-test']);
    $prepared = $stmt->fetchColumn() === 'prepared-test';
    $valid = false; $unexpected = false;
    foreach ($pdo->query('SHOW GRANTS')->fetchAll(PDO::FETCH_COLUMN) as $grant) {
        if (preg_match('/^GRANT USAGE ON \*\.\* TO /i', $grant)) {
            if (stripos($grant, 'WITH GRANT OPTION') !== false) $unexpected = true;
        } elseif (preg_match('/^GRANT (.+) ON `?proani`?\.\* TO /i', $grant, $m)) {
            $perms = array_map('trim', explode(',', strtoupper($m[1]))); sort($perms);
            if ($perms === ['DELETE','INSERT','SELECT','UPDATE'] && stripos($grant, 'WITH GRANT OPTION') === false) $valid = true;
            else $unexpected = true;
        } else $unexpected = true;
    }
    echo json_encode(['database'=>$db === 'proani','account'=>$account === 'proani_app@127.0.0.1','prepared'=>$prepared,'least_privilege'=>$valid && !$unexpected]);
} catch (Throwable $e) { echo '{"connection":false}'; exit(1); }
