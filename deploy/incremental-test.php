<?php
declare(strict_types=1);
require __DIR__.'/incremental-backup.php';
$base=sys_get_temp_dir().'/proani-inc-'.bin2hex(random_bytes(8));mkdir($base,0700);$pass=bin2hex(random_bytes(20));$n=0;
function check(bool $ok,string $label):void{global $n;if(!$ok)throw new RuntimeException($label);++$n;echo "PASS $label\n";}
function rejects(callable $f):bool{try{$f();return false;}catch(Throwable){return true;}}
function clean(string $p):void{if(is_dir($p)&&!is_link($p)){foreach(scandir($p) as $e)if($e!=='.'&&$e!=='..')clean($p.'/'.$e);rmdir($p);}else unlink($p);}
try{$id=str_repeat('a',64);$s=[];foreach(['database.json','database.local.php','auth-date.local.php','media-config.json',"media/$id.bin","media/$id.json"] as $name)$s[$name]=['data'=>'fixture-'.$name];
$a=incrementalSnapshot($base.'/a',$pass,$s,null,0);check($a['new']===6&&$a['reused']===0,'initial encrypted snapshot');
$s['database.json']['data']='changed fixture';$b=incrementalSnapshot($base.'/b',$pass,$s,$base.'/a',0);check($b['new']===1&&$b['reused']===5,'only changed entry encrypted');
[$k,$m]=backupManifest($base.'/a',$pass);sodium_memzero($k);[$k,$m2]=backupManifest($base.'/b',$pass);sodium_memzero($k);check($m['media-config.json']['id']===$m2['media-config.json']['id'],'ciphertext identity reused');
check($m['database.json']['id']!==$m2['database.json']['id'],'changed entry independently stored');
mkdir($base.'/restore');check(backupVerify($base.'/b',$pass,$base.'/restore')===6,'legacy restore compatible');check(file_get_contents($base.'/restore/database.json')==='changed fixture','exact restored data');
check(rejects(fn()=>backupVerify($base.'/b','wrong password 123456')),'wrong password rejected');
check(rejects(fn()=>incrementalSnapshot($base.'/b',$pass,$s,$base.'/a',0)),'existing snapshot not overwritten');
check(rejects(fn()=>incrementalSnapshot($base.'/no-space',$pass,$s,null,PHP_INT_MAX)),'insufficient capacity rejected');
$bad=$s;unset($bad["media/$id.json"]);check(rejects(fn()=>incrementalSnapshot($base.'/unpaired',$pass,$bad,null,0)),'unpaired media rejected');
clean($base.'/a');check(backupVerify($base.'/b',$pass)===6,'retained snapshot survives earlier directory removal');
$p=$base.'/b/'.$m2['database.json']['id'].'.enc';file_put_contents($p,'bad');check(rejects(fn()=>backupVerify($base.'/b',$pass)),'tamper rejected');echo "TOTAL: $n/12 PASS\n";
}finally{clean($base);}
