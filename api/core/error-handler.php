<?php
declare(strict_types=1);
require_once __DIR__ . '/response.php';
function registerErrorHandling(): void {
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');
    error_reporting(E_ALL);
    $level = ob_get_level();
    ob_start();
    set_error_handler(static function(int $severity, string $message, string $file, int $line): bool {
        if (!(error_reporting() & $severity)) return false;
        throw new ErrorException($message, 0, $severity, $file, $line);
    });
    set_exception_handler(static function(Throwable $exception) use ($level): void {
        while (ob_get_level() > $level) {
            if (!ob_end_clean()) break;
        }
        error_log(sprintf('[ProAni API] %s in %s:%d', get_class($exception), $exception->getFile(), $exception->getLine()));
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store');
            header('X-Content-Type-Options: nosniff');
        }
        echo '{"success":false,"message":"Internal server error"}';
        exit(1);
    });
}
