<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'||$argc!==3)exit(1);
require __DIR__.'/../tests/backup-tool.php';
require __DIR__.'/../tests/media-lifecycle.php';
require_once __DIR__.'/../api/core/privacy.php';
function putNew(string $p,string $data):void {$f=fopen($p,'xb');if(!$f)throw new RuntimeException('Create failed');try{mediaWrite($f,$data);}finally{fclose($f);}chmod($p,0600);}
try{
 $root=realpath($argv[2]);$expected=realpath(dirname(__DIR__,3).'/proani-private'); // deploy/.. project; parent of htdocs
 $norm=fn($p)=>rtrim(strtolower(str_replace('\\','/',$p)),'/');
 if(!$root||!$expected||$norm(dirname($root))!==$norm($expected)||basename($root)!=='home-runtime'||count(scandir($root))!==2||is_link($root))throw new RuntimeException('Unsafe runtime path');
 $pass=rtrim((string)fgets(STDIN),"\r\n");if(strlen($pass)<16)throw new RuntimeException('Backup passphrase invalid');
 $source=realpath($argv[1]);if(!$source||!is_dir($source))throw new RuntimeException('Backup missing');
 [$key,$manifest]=backupManifest($source,$pass);$need=0;foreach($manifest as $e){if(!is_int($e['size']??null)||$e['size']<1)throw new RuntimeException('Manifest size invalid');$need+=$e['size'];}sodium_memzero($key);
 if(($manifest['database.json']['size']??PHP_INT_MAX)>64*1024*1024||($manifest['media-config.json']['size']??PHP_INT_MAX)>65536||($manifest['auth-date.local.php']['size']??PHP_INT_MAX)>65536)throw new RuntimeException('Backup metadata too large');
 $free=disk_free_space($root);if($free===false||$free<$need+20*1024*1024*1024)throw new RuntimeException('Not enough free disk');
 mkdir($root.'/private',0700);mkdir($root.'/config',0700);
 $private=$root.'/private';$config=$root.'/config';
 $count=backupVerify($source,$pass,$private);unset($pass);echo "PASS authenticated backup extracted ($count entries)\n";
 $cfg=json_decode(file_get_contents($private.'/media-config.json'),true,8,JSON_THROW_ON_ERROR);$master=base64_decode($cfg['key']??'',true);
 if($master===false||strlen($master)!==32||!is_int($cfg['quota']??null)||$cfg['quota']<1)throw new RuntimeException('Media config invalid');
 if(!is_dir($private.'/media'))mkdir($private.'/media',0700);
 $data=json_decode(file_get_contents($private.'/database.json'),true,64,JSON_THROW_ON_ERROR);
 if(count($data['users']??[])!==2||!is_array($data['shared_books']??null)||!supportedBookSet(array_column($data['shared_books'],'book_id')))throw new RuntimeException('Invalid database seed');
 foreach($data['shared_books'] as $row)if($row['content']!==null&&!str_starts_with($row['content'],BOOK_CIPHER_PREFIX))throw new RuntimeException('Migrate plaintext before publishing');
 [$books,$refs,$legacy]=lifecycleBooks($data['shared_books'],$master);if($legacy)throw new RuntimeException('Legacy media needs migration');
 $c=['dir'=>$private.'/media','key'=>$master,'quota'=>$cfg['quota']];$inv=lifecycleInventory($c,$refs);$s=$inv['summary'];if($s['invalidPairs']||$s['unexpectedEntries']||$s['missingReferences'])throw new RuntimeException('Media inventory invalid');
 foreach($inv['valid'] as $id=>$meta)lifecycleVerify($c,$id,$meta);
 if(is_file($private.'/privacy-state.enc'))privacyOpen(file_get_contents($private.'/privacy-state.enc'),$master);
 echo 'PASS original media hashes ('.count($inv['valid'])." objects)\n";
 // Parse only the known single-string PHP config format; never execute a PHP file from backup.
 $date=file_get_contents($private.'/auth-date.local.php');if(!preg_match('~^\s*<\?php\s+(?:declare\(strict_types=1\);\s+)?return\s+\'([^\'\r\n]+)\'\s*;\s*$~D',$date,$m)||!in_array(password_get_info($m[1])['algoName'],['argon2id','bcrypt'],true))throw new RuntimeException('Unexpected date verifier format');
 putNew($config.'/auth-date.local.php','<?php return '.var_export($m[1],true).';');
 $p=bin2hex(random_bytes(32));putNew($config.'/db-password.txt',$p);putNew($config.'/db-root-password.txt',bin2hex(random_bytes(32)));putNew($config.'/database.local.php','<?php return '.var_export(['host'=>'db','port'=>3306,'database'=>'proani','username'=>'proani_app','password'=>$p],true).';');
 $tokens=[];$hashes=[];foreach(['hoa','huong'] as $u){$tokens[$u]=bin2hex(random_bytes(32));$hashes[$u]=hash('sha256',$tokens[$u]);}putNew($config.'/gate-hashes.json',json_encode($hashes,JSON_THROW_ON_ERROR));
 $cfg['directory']='/srv/xampp/proani-private/media';$cfg['quota']=min($cfg['quota'],115672647168);if($s['pairedBytes']>$cfg['quota'])throw new RuntimeException('Existing media exceeds conservative quota');
 if(file_put_contents($private.'/media-config.json',json_encode($cfg,JSON_THROW_ON_ERROR))===false)throw new RuntimeException('Config write failed');
 if(!rename($private.'/database.json',$root.'/seed.json')||!unlink($private.'/database.local.php')||!unlink($private.'/auth-date.local.php'))throw new RuntimeException('Seed cleanup failed');
 putNew($root.'/prepared.txt',"Prepared from authenticated backup; no active source modified.\n");
 echo "PASS separate runtime prepared. Save these NEW outer gate passwords in a password manager; do not paste them into chat.\n";foreach($tokens as $u=>$token)echo "$u : $token\n";
}catch(Throwable $e){fwrite(STDERR,"FAIL home preparation. Existing source and backup unchanged; partial runtime retained outside webroot. Do not start it.\n");exit(1);}
