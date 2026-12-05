<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require_once __DIR__ . '/../api/core/error-handler.php';
registerErrorHandling();
echo 'Synthetic partial output';
if (($argv[1] ?? '') === 'warning') trigger_error('Synthetic warning', E_USER_WARNING);
throw new RuntimeException('Synthetic private error');
