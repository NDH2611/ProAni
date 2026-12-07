<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../api/core/media.php';
$results=[];function check(string $name,bool $ok):void{global $results;$results[$name]=$ok;}
$key=random_bytes(32);$bytes=random_bytes(MEDIA_CHUNK+17);$in=fopen('php://memory','w+b');$enc=fopen('php://memory','w+b');$out=fopen('php://memory','w+b');fwrite($in,$bytes);rewind($in);mediaEncrypt($in,$enc,$key,strlen($bytes));rewind($enc);$cipher=stream_get_contents($enc);rewind($enc);mediaDecrypt($enc,$out,$key,strlen($bytes));rewind($out);check('Original bytes preserved',hash('sha256',stream_get_contents($out))===hash('sha256',$bytes));check('Ciphertext not plaintext',!str_contains($cipher,substr($bytes,0,100)));check('Bounded chunk overhead',strlen($cipher)<=mediaCost(strlen($bytes)));
foreach(['tampered','wrong key','truncated'] as $mode){$f=fopen('php://memory','w+b');$v=$cipher;if($mode==='tampered')$v[30]=chr(ord($v[30])^1);if($mode==='truncated')$v=substr($v,0,-1);fwrite($f,$v);rewind($f);$failed=false;try{mediaDecrypt($f,null,$mode==='wrong key'?random_bytes(32):$key,strlen($bytes));}catch(Throwable){$failed=true;}check('Reject '.$mode,$failed);fclose($f);}
$id=hash('sha256',$bytes);check('Valid media reference',mediaRef('api/v1/media/file?id='.$id)===$id);check('Reject remote URL',mediaRef('https://example.com/'.$id)===null);check('Reject traversal',mediaRef('api/v1/media/file?id=../secret')===null);check('Reject SVG',!in_array('image/svg+xml',mediaTypes(),true));
$d=sys_get_temp_dir().'/proani-test-'.bin2hex(random_bytes(8));mkdir($d);try{file_put_contents($d.'/test',str_repeat('x',100));$c=['dir'=>$d,'quota'=>100];check('Quota usage',mediaUsage($c)===100);check('Full quota blocks',!mediaFits($c,1));check('Encryption overhead counted',mediaCost(100)>100);}finally{unlink($d.'/test');rmdir($d);}
$store=sys_get_temp_dir().'/proani-publish-'.bin2hex(random_bytes(8));
mkdir($store,0700);
$input=$store.'/fixture';
$legacyLock=$store.'/.lock';
$containerLock=$store.'-container.lock';
$previousLock=getenv('PROANI_MEDIA_LOCK_FILE', true);
try {
    $cfg=['dir'=>$store,'key'=>$key,'quota'=>67108864];
    putenv('PROANI_MEDIA_LOCK_FILE');
    $lock=mediaLock($cfg);
    check('Default runtime uses the media directory lock',is_file($legacyLock));
    fclose($lock);
    unlink($legacyLock);
    mkdir($legacyLock);
    putenv('PROANI_MEDIA_LOCK_FILE='.$containerLock);
    $failed=false;
    try { mediaSaveUpload($cfg,$input,'audio/wav',4,hash('sha256','test')); }
    catch (RuntimeException $exception) { $failed=$exception->getMessage()==='MEDIA_UPLOAD_LOCK_OPEN'; }
    check('Missing configured lock fails before staging',$failed&&!file_exists($containerLock));
    touch($containerLock);
    $lock=mediaLock($cfg);
    $second=fopen($containerLock,'r+b');
    check('Configured lock excludes another writer',!flock($second,LOCK_EX|LOCK_NB));
    fclose($lock);
    check('Configured lock releases after close',flock($second,LOCK_EX|LOCK_NB));
    fclose($second);
    $png=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aIu8AAAAASUVORK5CYII=');
    $wav='RIFF'.pack('V',40).'WAVEfmt '.pack('VvvVVvv',16,1,1,8000,8000,1,8).'data'.pack('V',4)."\x81\x80\x7f\x80";
    foreach (['image/png'=>$png,'audio/wav'=>$wav] as $mime=>$original) {
        file_put_contents($input,$original);
        $mediaId=hash('sha256',$original);
        $size=strlen($original);
        check('Publish '.$mime,mediaSaveUpload($cfg,$input,$mime,$size,$mediaId)===false);
        $binary=$store.'/'.$mediaId.'.bin';
        $meta=$store.'/'.$mediaId.'.json';
        check('Deduplicate '.$mime,mediaSaveUpload($cfg,$input,$mime,$size,$mediaId)===true);
        $encrypted=file_get_contents($binary);
        unlink($meta);
        check('Repair missing metadata '.$mime,mediaSaveUpload($cfg,$input,$mime,$size,$mediaId)===true);
        check('Preserve existing ciphertext '.$mime,file_get_contents($binary)===$encrypted);
        $stream=fopen($binary,'rb');
        $verified=fopen('php://memory','w+b');
        mediaDecrypt($stream,$verified,$cfg['key'],$size,$mediaId);
        rewind($verified);
        check('Download exact '.$mime,stream_get_contents($verified)===$original);
        fclose($stream);
        fclose($verified);
    }
    $badId=hash('sha256','corrupt fixture');
    $badFile=$store.'/'.$badId.'.bin';
    file_put_contents($badFile,'broken ciphertext');
    $failed=false;
    try { mediaSaveUpload($cfg,$input,'audio/wav',strlen('corrupt fixture'),$badId); }
    catch (RuntimeException $exception) { $failed=$exception->getMessage()==='MEDIA_UPLOAD_RECOVER'; }
    check('Reject damaged orphan without changing it',$failed&&file_get_contents($badFile)==='broken ciphertext');
    $retryId=hash('sha256','truncated upload');
    $failed=false;
    try { mediaSaveUpload($cfg,$input,'audio/wav',filesize($input)+200,$retryId); }
    catch (RuntimeException $exception) { $failed=$exception->getMessage()==='MEDIA_UPLOAD_ENCRYPT'; }
    check('Failed encryption leaves no published or staged object',$failed&&!glob($store.'/'.$retryId.'.*'));
    check('Container uploads leave the legacy lock untouched',is_dir($legacyLock));
} finally {
    putenv($previousLock===false?'PROANI_MEDIA_LOCK_FILE':'PROANI_MEDIA_LOCK_FILE='.$previousLock);
    if (is_dir($legacyLock)) rmdir($legacyLock);
    if (is_file($containerLock)) unlink($containerLock);
    foreach (new FilesystemIterator($store) as $file) unlink($file->getPathname());
    rmdir($store);
}
foreach($results as $n=>$ok)echo ($ok?'PASS':'FAIL')." $n\n";$n=count(array_filter($results));echo 'Media unit: '.$n.'/'.count($results).PHP_EOL;exit($n===count($results)?0:1);
