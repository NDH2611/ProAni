<?php
declare(strict_types=1);
// No request body, identity, IP, query string, cookie or secret is logged.
function securityLogEvent(string $path, string $method, int $status): ?array {
    $route = preg_match('~(?:^|/)api/v1/auth/(date|login|logout)$~D', $path, $m) ? 'auth/'.$m[1] : null;
    if ($route === null && !in_array($status,[401,403,429,500,503],true)) return null;
    if ($route !== null && $method !== 'POST') $route = null;
    if ($route === null && !in_array($status,[401,403,429,500,503],true)) return null;
    return ['time'=>gmdate('c'),'event'=>$route ?? 'api/rejected-or-error','status'=>$status];
}
function securityLogAppend(string $dir,array $event,int $limit=262144): bool {
    if (!is_dir($dir) || is_link($dir) || $limit<256) return false;
    // Rebuild a strictly allowlisted record, never serialize arbitrary input.
    if (!in_array($event['event']??null,['auth/date','auth/login','auth/logout','api/rejected-or-error'],true) || !is_int($event['status']??null) || $event['status']<100 || $event['status']>599) return false;
    $line=json_encode(['time'=>gmdate('c'),'event'=>$event['event'],'status'=>$event['status']],JSON_THROW_ON_ERROR)."\n";
    $lock=$dir.'/security-events.lock';$file=$dir.'/security-events.log';$old=$file.'.1';
    foreach([$lock,$file,$old] as $p) if(is_link($p)|| (file_exists($p)&&!is_file($p))) return false;
    $fp=@fopen($lock,'c+b');if(!$fp)return false;
    try {
        if(!flock($fp,LOCK_EX|LOCK_NB))return false; // no request waiting behind logging
        clearstatcache(true,$file);
        if(is_file($file)&&filesize($file)+strlen($line)>$limit){if(is_file($old)&&!@unlink($old))return false;if(!@rename($file,$old))return false;}
        return @file_put_contents($file,$line,FILE_APPEND)===strlen($line);
    } finally {flock($fp,LOCK_UN);fclose($fp);}
}
function securityLogRegister(): void {
    register_shutdown_function(static function():void {
        try {
            $path=parse_url($_SERVER['REQUEST_URI']??'',PHP_URL_PATH);
            if(!is_string($path))return;
            $event=securityLogEvent($path,$_SERVER['REQUEST_METHOD']??'',(int)http_response_code());
            if($event===null)return;
            $dir=dirname(dirname(__DIR__,2),2).'/proani-private';
            $real=realpath($dir);$doc=realpath($_SERVER['DOCUMENT_ROOT']??'');
            if(!$real||!$doc)return;
            $norm=static fn($s)=>rtrim(strtolower(str_replace('\\','/',$s)),'/');
            if($norm($real)===$norm($doc)||str_starts_with($norm($real),$norm($doc).'/'))return;
            securityLogAppend($real,$event);
        } catch(Throwable) { /* best effort; never expose logging errors to client */ }
    });
}
