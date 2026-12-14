<?php
declare(strict_types=1);
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/response.php';
function authSession(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $secure = isset($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off' && $_SERVER['HTTPS'] !== '';
    if (!$secure && !in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1','::1'], true)) errorResponse('HTTPS required', 403);
    ini_set('session.use_strict_mode','1');
    ini_set('session.use_only_cookies','1');
    ini_set('session.use_trans_sid','0');
    ini_set('session.gc_maxlifetime','43200');
    session_name('PROANI_SESSION');
    $path = rtrim(str_replace('\\','/',dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'))),'/') . '/';
    session_set_cookie_params(['lifetime'=>0,'path'=>$path,'secure'=>$secure,'httponly'=>true,'samesite'=>'Strict']);
    session_start();
    $now = time();
    if (isset($_SESSION['uid']) && ($now - (int)($_SESSION['last'] ?? 0) > 1800 || $now - (int)($_SESSION['issued'] ?? 0) > 43200)) {
        $_SESSION = []; session_regenerate_id(true);
    }
    if (isset($_SESSION['uid'])) $_SESSION['last'] = $now;
    if (!isset($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
}
function requireCsrf(): void {
    authSession();
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || !hash_equals($_SESSION['csrf'], $token)) errorResponse('Invalid CSRF token',403);
}
function requireUser(): int {
    authSession();
    if (!isset($_SESSION['uid'])) errorResponse('Authentication required',401);
    return (int)$_SESSION['uid'];
}
function authJson(int $maxBytes = 4096): array {
    $type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($type !== 'application/json') errorResponse('JSON required',415);
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || strlen($raw)>$maxBytes) errorResponse('Request too large',413);
    try { $data = json_decode($raw,true,8,JSON_THROW_ON_ERROR); } catch (JsonException $e) { errorResponse('Invalid JSON',400); }
    if (!is_array($data) || array_is_list($data)) errorResponse('Invalid JSON object',400);
    return $data;
}
function reserveLoginAttempt(PDO $pdo): void {
    // A shared DB bucket limits distributed guessing, independent of cookie/IP.
    $now=time(); $pdo->beginTransaction();
    try {
        $stmt=$pdo->prepare('INSERT INTO auth_rate_limit (bucket,window_start,attempts) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE bucket=bucket');
        $stmt->execute(['login-global',$now]);
        $stmt=$pdo->prepare('SELECT window_start,attempts FROM auth_rate_limit WHERE bucket=? FOR UPDATE');
        $stmt->execute(['login-global']); $row=$stmt->fetch();
        $start=(int)$row['window_start']; $count=(int)$row['attempts'];
        if ($now-$start>=300) { $start=$now; $count=0; }
        if ($count>=12) { $pdo->commit(); header('Retry-After: '.max(1,300-($now-$start))); errorResponse('Too many attempts',429); }
        $stmt=$pdo->prepare('UPDATE auth_rate_limit SET window_start=?,attempts=? WHERE bucket=?');
        $stmt->execute([$start,$count+1,'login-global']); $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
}
