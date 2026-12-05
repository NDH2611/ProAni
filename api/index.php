<?php
declare(strict_types=1);
require_once __DIR__ . '/core/response.php';
require_once __DIR__ . '/core/error-handler.php';
registerErrorHandling();
require_once __DIR__ . '/core/request.php';
require_once __DIR__ . '/core/router.php';
require_once __DIR__ . '/routes/health.php';
$router = new Router();
$router->get('/v1/health', 'healthHandler');
$router->get('/v1/health/database', 'databaseHealthHandler');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/');
if (!is_string($path)) errorResponse('Invalid request path', 400);
if ($path === $base) $path = '/';
elseif (str_starts_with($path, $base . '/')) $path = substr($path, strlen($base));
else errorResponse('Route not found', 404);
$router->dispatch(requestMethod(), $path);
