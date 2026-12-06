<?php
declare(strict_types=1);
function database(): PDO {
    static $connection = null;
    if ($connection instanceof PDO) return $connection;
    $path = __DIR__ . '/../config/database.local.php';
    if (!is_file($path)) throw new RuntimeException('Database configuration unavailable');
    $config = require $path;
    if (!is_array($config)) throw new RuntimeException('Invalid database configuration');
    foreach (['host','port','database','username','password'] as $key) {
        if (!isset($config[$key])) throw new RuntimeException('Invalid database configuration');
    }
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $config['host'], $config['port'], $config['database']);
    $connection = new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_PERSISTENT => false,
    ]);
    return $connection;
}
