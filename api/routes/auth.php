<?php
declare(strict_types=1);
require_once __DIR__ . '/../core/auth.php';
require_once __DIR__ . '/../core/auth-verifier.php';
function csrfHandler(): never { authSession(); successResponse(['csrf'=>$_SESSION['csrf']]); }
function dateHandler(): never {
    requireCsrf(); $data=authJson();
    unset($_SESSION['gate_date'], $_SESSION['gate_until']);
    $date=$data['date'] ?? null;
    if (!is_string($date)||!preg_match('/^[0-9]{8}$/D',$date)) errorResponse('Invalid date format',400);
    reserveLoginAttempt(database());
    $config=__DIR__.'/../config/auth-date.local.php';
    if (!is_file($config)) throw new RuntimeException('Date configuration missing');
    $hash=require $config;
    if (!is_string($hash)||!authVerifySecret($date,$hash)) errorResponse('Invalid date',401);
    $_SESSION['gate_date']=$date; $_SESSION['gate_until']=time()+300;
    successResponse(['verified'=>true]);
}
function loginHandler(): never {
    requireCsrf(); $data=authJson();
    $name=$data['username'] ?? null; $password=$data['password'] ?? null;
    if (!is_string($name)||!is_string($password)||!in_array($name,['hoa','huong'],true)||!preg_match('/^[0-9]{6}$/D',$password)) errorResponse('Invalid credentials',400);
    if (!isset($_SESSION['gate_date']) || time()>=(int)($_SESSION['gate_until']??0)) {
        unset($_SESSION['gate_date'],$_SESSION['gate_until']); errorResponse('Date verification required',409);
    }
    $pdo=database(); reserveLoginAttempt($pdo);
    $stmt=$pdo->prepare('SELECT id,username,password_hash FROM users WHERE username=?'); $stmt->execute([$name]); $user=$stmt->fetch();
    $material=hash('sha256',$_SESSION['gate_date']."\0".$password);
    if (!$user || !authVerifySecret($material,$user['password_hash'])) errorResponse('Invalid credentials',401);
    session_regenerate_id(true); $_SESSION=['uid'=>(int)$user['id'],'username'=>$user['username'],'issued'=>time(),'last'=>time(),'csrf'=>bin2hex(random_bytes(32))];
    successResponse(['username'=>$user['username'],'csrf'=>$_SESSION['csrf']]);
}
function meHandler(): never { $id=requireUser(); successResponse(['id'=>$id,'username'=>$_SESSION['username'],'csrf'=>$_SESSION['csrf']]); }
function logoutHandler(): never {
    requireCsrf(); $_SESSION=[];
    $params=session_get_cookie_params();
    setcookie(session_name(),'', ['expires'=>time()-3600,'path'=>$params['path'],'secure'=>$params['secure'],'httponly'=>true,'samesite'=>'Strict']);
    session_destroy(); successResponse(['loggedOut'=>true]);
}
