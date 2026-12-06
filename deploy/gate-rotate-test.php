<?php
declare(strict_types=1);
require __DIR__.'/gate-rotate.php';
$p=sys_get_temp_dir().'/proani-rotate-'.bin2hex(random_bytes(8));mkdir($p,0700);$f=$p.'/gate-hashes.json';$n=0;
function check(bool $v,string $s):void{global $n;if(!$v)throw new RuntimeException($s);++$n;echo "PASS $s\n";}
try{$a=['hoa'=>hash('sha256',random_bytes(32)),'huong'=>hash('sha256',random_bytes(32))];file_put_contents($f,json_encode($a));$t=rotateGate($f,'hoa');$b=json_decode(file_get_contents($f),true);check(strlen($t)===64&&$b['hoa']===hash('sha256',$t),'new token matches stored hash');check($a['hoa']!==$b['hoa'],'old token hash replaced');check($a['huong']===$b['huong'],'other account unchanged');try{rotateGate($f,'invalid');$reject=false;}catch(Throwable){$reject=true;}check($reject&&json_decode(file_get_contents($f),true)===$b,'invalid account leaves hashes unchanged');check(count(scandir($p))===3,'no temporary file remains');echo "TOTAL: $n/5 PASS\n";}finally{unlink($f);rmdir($p);}
