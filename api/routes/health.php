<?php
declare(strict_types=1);
require_once __DIR__ . '/../core/database.php';
function healthHandler(): never {
    successResponse(['service'=>'ProAni API','status'=>'healthy','timestamp'=>gmdate('c')]);
}
function databaseHealthHandler(): never {
    try {
        if ((int) database()->query('SELECT 1')->fetchColumn() !== 1) throw new RuntimeException('Unexpected database result');
    } catch (Throwable $e) {
        error_log('[ProAni Database] ' . get_class($e));
        errorResponse('Service unavailable', 503);
    }
    successResponse(['status'=>'healthy']);
}
