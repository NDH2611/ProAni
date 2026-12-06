<?php
declare(strict_types=1);
require_once __DIR__ . '/core/response.php';
require_once __DIR__ . '/core/error-handler.php';
registerErrorHandling();
require_once __DIR__ . '/core/security.php';
apiSecurityHeaders();
require_once __DIR__ . '/core/request.php';
require_once __DIR__ . '/core/router.php';
require_once __DIR__ . '/routes/health.php';
require_once __DIR__ . '/routes/auth.php';
require_once __DIR__ . '/routes/books.php';
require_once __DIR__ . '/routes/media.php';
$router = new Router();
$router->get('/v1/media/quota','mediaQuotaHandler');
$router->post('/v1/media/upload','mediaUploadHandler');
$router->get('/v1/media/file','mediaFileHandler');
foreach (['art','diary','album','voice'] as $bookId) {
    $router->get('/v1/books/'.$bookId, static fn()=>bookGet($bookId));
    $router->post('/v1/books/'.$bookId, static fn()=>bookSave($bookId));
}
$router->get('/v1/auth/csrf', 'csrfHandler');
$router->post('/v1/auth/date', 'dateHandler');
$router->post('/v1/auth/login', 'loginHandler');
$router->get('/v1/auth/me', 'meHandler');
$router->post('/v1/auth/logout', 'logoutHandler');
$router->get('/v1/health', 'healthHandler');
$router->get('/v1/health/database', 'databaseHealthHandler');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/');
if (!is_string($path)) errorResponse('Invalid request path', 400);
if ($path === $base) $path = '/';
elseif (str_starts_with($path, $base . '/')) $path = substr($path, strlen($base));
else errorResponse('Route not found', 404);
$router->dispatch(requestMethod(), $path);
