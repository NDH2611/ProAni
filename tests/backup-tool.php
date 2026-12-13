<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require __DIR__.'/../api/core/media.php';
require __DIR__.'/../api/core/database.php';
// Offline backup only. Stop Apache and all other writers first. MySQL stays running.
function backupKey(string $pass,string $salt): string {
    return sodium_crypto_pwhash(32,$pass,$salt,SODIUM_CRYPTO_PWHASH_OPSLIMIT_MODERATE,SODIUM_CRYPTO_PWHASH_MEMLIMIT_MODERATE,SODIUM_CRYPTO_PWHASH_ALG_ARGON2ID13);
}
function backupPath(string $p): string {
    $parent=realpath(dirname($p));if(!$parent||basename($p)==='.'||basename($p)==='..')throw new RuntimeException('Invalid destination');
    $p=$parent.DIRECTORY_SEPARATOR.basename($p);$norm=fn($s)=>strtolower(str_replace('\\','/',$s));$pNorm=$norm($p);$root=$norm(dirname(__DIR__,2));
    if($pNorm===$root||str_starts_with($pNorm,$root.'/'))throw new RuntimeException('Destination inside web root');
    if(file_exists($p)||is_link($p))throw new RuntimeException('Destination already exists');return $p;
}
function backupPut(string $dir,string $name,$in,int $size,string $key,array &$manifest): void {
    if($size<1)throw new RuntimeException('Empty backup entry');$id=bin2hex(random_bytes(16));$out=fopen($dir.'/'.$id.'.enc','xb');if(!$out)throw new RuntimeException('Cannot create backup entry');
    try{mediaEncrypt($in,$out,$key,$size);}finally{fclose($out);}
    $manifest[$name]=['id'=>$id,'size'=>$size,'sha256'=>hash_file('sha256',$dir.'/'.$id.'.enc')];
}
function backupString(string $dir,string $name,string $data,string $key,array &$manifest): void {$in=fopen('php://memory','w+b');try{mediaWrite($in,$data);rewind($in);backupPut($dir,$name,$in,strlen($data),$key,$manifest);}finally{fclose($in);}}
function backupFile(string $dir,string $name,string $path,string $key,array &$manifest): void {if(!is_file($path)||is_link($path))throw new RuntimeException('Source file unavailable');$in=fopen($path,'rb');if(!$in)throw new RuntimeException('Cannot open source');try{backupPut($dir,$name,$in,filesize($path),$key,$manifest);}finally{fclose($in);}}
function backupManifest(string $dir,string $pass): array {
    $raw=file_get_contents($dir.'/manifest.json');if($raw===false||strlen($raw)>64*1024*1024)throw new RuntimeException('Invalid manifest');$outer=json_decode($raw,true,8,JSON_THROW_ON_ERROR);
    if(($outer['version']??null)!==1)throw new RuntimeException('Unsupported backup version');
    $salt=base64_decode($outer['salt'],true);$nonce=base64_decode($outer['nonce'],true);$cipher=base64_decode($outer['cipher'],true);
    if($salt===false||strlen($salt)!==16||$nonce===false||strlen($nonce)!==24||$cipher===false)throw new RuntimeException('Invalid manifest');
    $key=backupKey($pass,$salt);$plain=sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($cipher,'ProAni backup v1',$nonce,$key);if($plain===false)throw new RuntimeException('Wrong passphrase or damaged manifest');
    $m=json_decode($plain,true,8,JSON_THROW_ON_ERROR);return [$key,$m];
}
function backupNameValid(string $name): bool {return in_array($name,['database.json','database.local.php','auth-date.local.php','media-config.json','privacy-state.enc'],true)||preg_match('~^media/[a-f0-9]{64}\.(?:bin|json)$~D',$name)===1;}
function backupVerify(string $dir,string $pass,?string $dest=null): int {
    [$key,$m]=backupManifest($dir,$pass);$count=0;$seen=[];
    foreach(['database.json','database.local.php','auth-date.local.php','media-config.json'] as $required)if(!isset($m[$required]))throw new RuntimeException('Missing required entry');
    foreach($m as $name=>$entry){if(!backupNameValid($name)||!preg_match('/^[a-f0-9]{32}$/D',$entry['id']??'')||!is_int($entry['size']??null)||$entry['size']<1||isset($seen[$entry['id']]))throw new RuntimeException('Invalid entry');$seen[$entry['id']]=true;$p=$dir.'/'.$entry['id'].'.enc';if(!is_file($p)||is_link($p)||!hash_equals((string)($entry['sha256']??''),hash_file('sha256',$p)))throw new RuntimeException('Missing or altered entry');$in=fopen($p,'rb');$out=null;try{if($dest!==null){$target=$dest.'/'.$name;if(!is_dir(dirname($target)))mkdir(dirname($target),0700,true);$out=fopen($target,'xb');if(!$out)throw new RuntimeException('Cannot extract');chmod($target,0600);}mediaDecrypt($in,$out,$key,$entry['size']);}finally{fclose($in);if(is_resource($out))fclose($out);}++$count;}
    sodium_memzero($key);return $count;
}
function backupDatabaseRows(PDO $pdo): array {
    $rows = [];
    foreach (['users', 'shared_books'] as $table) {
        $rows[$table] = $pdo->query('SELECT * FROM '.$table)->fetchAll(PDO::FETCH_ASSOC);
    }
    $tetExists = $pdo->query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='tet_draws'");
    if ((int)$tetExists->fetchColumn() === 1) {
        $rows['tet_draws'] = $pdo->query('SELECT * FROM tet_draws ORDER BY user_id')->fetchAll(PDO::FETCH_ASSOC);
    }
    return $rows;
}
function backupCreate(string $dir,string $pass): int {
    $root=dirname(__DIR__);$c=mediaConfig();$norm=fn($s)=>strtolower(str_replace('\\','/',$s));if(str_starts_with($norm($dir),$norm($c['dir']).'/')||$norm($dir)===$norm($c['dir']))throw new RuntimeException('Backup inside active media store');
    $lock=mediaLock($c);$pdo=database();$m=[];$salt=random_bytes(16);$key=backupKey($pass,$salt);
    try{if(!mkdir($dir,0700))throw new RuntimeException('Cannot create backup folder');$pdo->beginTransaction();$db=backupDatabaseRows($pdo);$pdo->commit();
        backupString($dir,'database.json',json_encode($db,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),$key,$m);
        foreach(['database.local.php','auth-date.local.php'] as $name)backupFile($dir,$name,$root.'/api/config/'.$name,$key,$m);
        $cfg=dirname($root,2).'/proani-private/media-config.json';backupFile($dir,'media-config.json',$cfg,$key,$m);
        $privacy=dirname($cfg).'/privacy-state.enc';if(is_file($privacy))backupFile($dir,'privacy-state.enc',$privacy,$key,$m);
        foreach(new DirectoryIterator($c['dir']) as $f){if($f->isDot()||$f->getFilename()==='.lock')continue;$name='media/'.$f->getFilename();if(!$f->isFile()||!backupNameValid($name))throw new RuntimeException('Unexpected media file; review required');backupFile($dir,$name,$f->getPathname(),$key,$m);}
        foreach($m as $name=>$entry){if(str_ends_with($name,'.bin')&&!isset($m[substr($name,0,-4).'.json']))throw new RuntimeException('Unpaired media');if(str_starts_with($name,'media/')&&str_ends_with($name,'.json')&&!isset($m[substr($name,0,-5).'.bin']))throw new RuntimeException('Unpaired media');}
        $nonce=random_bytes(24);$cipher=sodium_crypto_aead_xchacha20poly1305_ietf_encrypt(json_encode($m,JSON_THROW_ON_ERROR),'ProAni backup v1',$nonce,$key);$json=json_encode(['version'=>1,'salt'=>base64_encode($salt),'nonce'=>base64_encode($nonce),'cipher'=>base64_encode($cipher)],JSON_THROW_ON_ERROR);if(file_put_contents($dir.'/manifest.json',$json)!==strlen($json))throw new RuntimeException('Manifest write failed');
    }finally{if($pdo->inTransaction())$pdo->rollBack();flock($lock,LOCK_UN);fclose($lock);sodium_memzero($key);}return backupVerify($dir,$pass);
}
if(realpath($_SERVER['SCRIPT_FILENAME']??'')!==__FILE__)return;
try{$mode=$argv[1]??'';$source=$argv[2]??'';$pass=rtrim((string)fgets(STDIN),"\r\n");if(strlen($pass)<16)throw new RuntimeException('Passphrase must be at least 16 bytes');
    if($mode==='create')$count=backupCreate(backupPath($source),$pass);
    elseif($mode==='verify')$count=backupVerify($source,$pass);
    elseif($mode==='extract'){$dest=backupPath($argv[3]??'');backupVerify($source,$pass);if(!mkdir($dest,0700))throw new RuntimeException('Cannot create recovery folder');$count=backupVerify($source,$pass,$dest);}
    else throw new RuntimeException('Unknown operation');echo "PASS $mode: $count authenticated entries\n";
}catch(Throwable $e){fwrite(STDERR,"FAIL backup operation. Check paths, space, passphrase and file integrity. Partial output must not be treated as a valid backup.\n");exit(1);}
