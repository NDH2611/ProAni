<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'||$argc!==2)exit(1);
$d=$argv[1];
if(!is_dir($d)||count(scandir($d))!==2)throw new RuntimeException('Fixture directory must be empty');
mkdir($d.'/config',0700);mkdir($d.'/private',0700);mkdir($d.'/private/media',0700);
function fixturePut(string $path,string $value):void { $f=fopen($path,'xb'); if(!$f)throw new RuntimeException('Cannot create fixture'); try{if(fwrite($f,$value)!==strlen($value))throw new RuntimeException('Write failed');}finally{fclose($f);}chmod($path,0600); }
$p=bin2hex(random_bytes(32));
fixturePut($d.'/config/db-password.txt',$p);fixturePut($d.'/config/db-root-password.txt',bin2hex(random_bytes(32)));
fixturePut($d.'/config/database.local.php','<?php return '.var_export(['host'=>'db','port'=>3306,'database'=>'proani','username'=>'proani_app','password'=>$p],true).';');
fixturePut($d.'/config/auth-date.local.php','<?php return '.var_export(password_hash('01012000',PASSWORD_ARGON2ID),true).';');
fixturePut($d.'/private/media-config.json',json_encode(['key'=>base64_encode(random_bytes(32)),'directory'=>'/srv/xampp/proani-private/media','quota'=>67108864],JSON_THROW_ON_ERROR));
echo "PASS isolated fixture generated; no real accounts or keys copied\n";
