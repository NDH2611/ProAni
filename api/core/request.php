<?php
declare(strict_types=1);
require_once __DIR__ . '/response.php';
function requestMethod(): string { return strtoupper($_SERVER['REQUEST_METHOD'] ?? ''); }
function requireMethod(string ...$allowedMethods): void {
    if (!in_array(requestMethod(), $allowedMethods, true)) {
        header('Allow: ' . implode(', ', $allowedMethods));
        errorResponse('Method not allowed', 405);
    }
}
