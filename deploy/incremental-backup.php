<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require_once __DIR__.'/../tests/backup-tool.php';
// v1-compatible snapshots. Only immutable ciphertext objects are hard-linked.
function incrementalSnapshot(string $dest,string $pass,array $sources,?string $previous=null,int $reserve=21474836480): array {
    $dest=backupPath($dest);$parent=dirname($dest);$old=[];$salt=random_bytes(16);$key=null;
    if($previous!==null){$previous=realpath($previous);if(!$previous||dirname($previous)!==$parent||is_link($previous))throw new RuntimeException('Previous snapshot must be sibling');backupVerify($previous,$pass);[$key,$old]=backupManifest($previous,$pass);$outer=json_decode(file_get_contents($previous.'/manifest.json'),true,8,JSON_THROW_ON_ERROR);$salt=base64_decode($outer['salt'],true);}
    $key??=backupKey($pass,$salt);$m=[];$reuse=0;$fresh=0;$bytes=0;
    try{
        foreach(['database.json','database.local.php','auth-date.local.php','media-config.json'] as $n)if(!isset($sources[$n]))throw new RuntimeException('Required entry missing');
        $plan=[];$need=0;
        foreach($sources as $name=>$src){if(!backupNameValid($name))throw new RuntimeException('Invalid source name');$file=$src['file']??null;if($file!==null&&(!is_file($file)||is_link($file)))throw new RuntimeException('Invalid source file');$size=$file!==null?filesize($file):strlen($src['data']);$hash=$file!==null?hash_file('sha256',$file):hash('sha256',$src['data']);if(!$size||!$hash)throw new RuntimeException('Invalid source');$e=$old[$name]??null;$same=$e&&$e['size']===$size&&hash_equals((string)($e['source_sha256']??''),$hash);$plan[$name]=[$src,$size,$hash,$same?$e:null];if(!$same)$need+=$size+65536+(int)ceil($size/1048576)*64;}
        foreach($plan as $name=>$unused){if(str_starts_with($name,'media/')){$other=str_ends_with($name,'.bin')?substr($name,0,-4).'.json':substr($name,0,-5).'.bin';if(!isset($plan[$other]))throw new RuntimeException('Unpaired media');}}
        $free=disk_free_space($parent);if($free===false||$free<$need+$reserve+67108864)throw new RuntimeException('Insufficient free space');
        if(!mkdir($dest,0700))throw new RuntimeException('Cannot create snapshot');
        foreach($plan as $name=>[$src,$size,$hash,$e]){
            if($e!==null){$id=$e['id'];if(!link($previous.'/'.$id.'.enc',$dest.'/'.$id.'.enc'))throw new RuntimeException('Hard link failed; NTFS or compatible filesystem required');$m[$name]=$e;++$reuse;}
            else{if(isset($src['file']))backupFile($dest,$name,$src['file'],$key,$m);else backupString($dest,$name,$src['data'],$key,$m);$m[$name]['source_sha256']=$hash;++$fresh;$bytes+=filesize($dest.'/'.$m[$name]['id'].'.enc');}
            $actual=isset($src['file'])?hash_file('sha256',$src['file']):hash('sha256',$src['data']);if(!hash_equals($hash,$actual))throw new RuntimeException('Source changed during snapshot');
        }
        $nonce=random_bytes(24);$cipher=sodium_crypto_aead_xchacha20poly1305_ietf_encrypt(json_encode($m,JSON_THROW_ON_ERROR),'ProAni backup v1',$nonce,$key);$raw=json_encode(['version'=>1,'salt'=>base64_encode($salt),'nonce'=>base64_encode($nonce),'cipher'=>base64_encode($cipher)],JSON_THROW_ON_ERROR);
        // Verify using the legacy recovery path; success marker written only after verification.
        if(file_put_contents($dest.'/manifest.json',$raw)!==strlen($raw))throw new RuntimeException('Manifest write failed');
        $count=backupVerify($dest,$pass);if(file_put_contents($dest.'/verified.txt',"verified\n")===false)throw new RuntimeException('Marker failed');
        return ['entries'=>$count,'reused'=>$reuse,'new'=>$fresh,'new_ciphertext_bytes'=>$bytes];
    }finally{sodium_memzero($key);}
}
function incrementalLocal(string $dest,string $pass,?string $previous):array {
    $root=dirname(__DIR__);$c=mediaConfig();$norm=fn($p)=>strtolower(str_replace('\\','/',$p));$d=$norm(realpath(dirname($dest)).'/'.basename($dest));$media=$norm(realpath($c['dir']));if($d===$media||str_starts_with($d,$media.'/'))throw new RuntimeException('Unsafe backup path');
    $lock=mediaLock($c);try{$pdo=database();$pdo->beginTransaction();try{$db=[];foreach(['users','shared_books'] as $table)$db[$table]=$pdo->query('SELECT * FROM '.$table)->fetchAll(PDO::FETCH_ASSOC);$pdo->commit();}finally{if($pdo->inTransaction())$pdo->rollBack();}
        $sources=['database.json'=>['data'=>json_encode($db,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)]];foreach(['database.local.php','auth-date.local.php'] as $n)$sources[$n]=['file'=>$root.'/api/config/'.$n];$cfg=dirname($root,2).'/proani-private/media-config.json';$sources['media-config.json']=['file'=>$cfg];if(is_file(dirname($cfg).'/privacy-state.enc'))$sources['privacy-state.enc']=['file'=>dirname($cfg).'/privacy-state.enc'];
        foreach(new DirectoryIterator($c['dir']) as $f){if($f->isDot()||$f->getFilename()==='.lock')continue;$sources['media/'.$f->getFilename()]=['file'=>$f->getPathname()];}return incrementalSnapshot($dest,$pass,$sources,$previous);
    }finally{flock($lock,LOCK_UN);fclose($lock);}
}
if(realpath($_SERVER['SCRIPT_FILENAME']??'')!==__FILE__)return;
try{if($argc<2||$argc>3)throw new RuntimeException('Invalid arguments');$pass=rtrim((string)fgets(STDIN),"\r\n");if(strlen($pass)<16)throw new RuntimeException('Passphrase too short');$result=incrementalLocal($argv[1],$pass,$argv[2]??null);echo json_encode($result,JSON_THROW_ON_ERROR)."\nPASS incremental snapshot verified\n";}catch(Throwable $e){fwrite(STDERR,"FAIL incremental snapshot; retain prior verified backups. Partial destination is not eligible.\n");exit(1);}
