<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require_once __DIR__.'/../api/core/security-log.php';
$n=0;function check67(bool $ok,string $name):void{global $n;if(!$ok)throw new RuntimeException($name);++$n;echo "PASS $name\n";}
$d=sys_get_temp_dir().'/proani-log-'.bin2hex(random_bytes(8));mkdir($d,0700);
try{
check67(securityLogEvent('/ProAni/api/v1/books/art','GET',200)===null,'normal reads not logged');
$e=securityLogEvent('/ProAni/api/v1/auth/login','POST',401);
check67($e['event']==='auth/login','login event');
check67(securityLogEvent('/ProAni/api/v1/media/file','GET',403)['event']==='api/rejected-or-error','denial event');
check67(securityLogEvent('/ProAni/api/v1/auth/logout','POST',200)['event']==='auth/logout','logout event');
check67(securityLogAppend($d,$e+['pin'=>'DO_NOT_LOG','query'=>'PRIVATE'],512),'write event');
check67(!str_contains(file_get_contents($d.'/security-events.log'),'DO_NOT_LOG'),'secret excluded');
check67(!securityLogAppend($d,['event'=>'arbitrary secret','status'=>200]),'invalid event rejected');
for($i=0;$i<30;$i++){if(!securityLogAppend($d,$e,512))throw new RuntimeException('append');}
check67(is_file($d.'/security-events.log.1'),'rotation');
check67(filesize($d.'/security-events.log')<=512&&filesize($d.'/security-events.log.1')<=512,'bounded storage');
$f=fopen($d.'/security-events.lock','c+b');flock($f,LOCK_EX);check67(!securityLogAppend($d,$e),'busy log skipped');flock($f,LOCK_UN);fclose($f);
check67(securityLogEvent('/ProAni/api/v1/books/art','POST',429)['status']===429,'rate limit event');
echo "Security 6.7 unit: $n/11 PASS\n";
}finally{foreach(glob($d.'/*') as $p)unlink($p);rmdir($d);}
