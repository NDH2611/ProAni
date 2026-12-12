<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require __DIR__.'/backup-tool.php';
require_once __DIR__.'/../api/core/book-crypto.php';
// Read-only recovery rehearsal: never imports SQL or changes active media.
function recoveryEntry(string $dir,array $entry,string $key,$out): void {
    $in=fopen($dir.'/'.$entry['id'].'.enc','rb');
    if(!$in)throw new RuntimeException('Entry unavailable');
    try{mediaDecrypt($in,$out,$key,$entry['size']);rewind($out);}finally{fclose($in);}
}
function recoveryJson(string $dir,array $entry,string $key): array {
    if($entry['size']>64*1024*1024)throw new RuntimeException('JSON entry exceeds audit bound');
    $out=fopen('php://memory','w+b');
    try{recoveryEntry($dir,$entry,$key,$out);$value=json_decode(stream_get_contents($out),true,64,JSON_THROW_ON_ERROR);if(!is_array($value))throw new RuntimeException('Invalid JSON');return $value;}finally{fclose($out);}
}
function recoveryMediaHash($in,string $key,int $size): string {
    $state=sodium_crypto_secretstream_xchacha20poly1305_init_pull(mediaRead($in,24),$key);$ctx=hash_init('sha256');$left=$size;
    while($left>0){$len=unpack('N',mediaRead($in,4))[1];$expected=min(MEDIA_CHUNK,$left);if($len!==$expected+17)throw new RuntimeException('Invalid media chunk');$r=sodium_crypto_secretstream_xchacha20poly1305_pull($state,mediaRead($in,$len));if($r===false)throw new RuntimeException('Invalid media key or ciphertext');[$plain,$tag]=$r;$left-=strlen($plain);if($tag!==($left===0?SODIUM_CRYPTO_SECRETSTREAM_XCHACHA20POLY1305_TAG_FINAL:0))throw new RuntimeException('Invalid media final tag');hash_update($ctx,$plain);}
    if(fread($in,1)!=='')throw new RuntimeException('Trailing media');return hash_final($ctx);
}
function recoveryRefs(mixed $value,array &$refs): void {
    if(is_array($value)){foreach($value as $v)recoveryRefs($v,$refs);return;}
    if(is_string($value)&&($id=mediaRef($value))!==null)$refs[$id]=true;
}
try {
    $dir=$argv[1]??'';$pass=rtrim((string)fgets(STDIN),"\r\n");
    $n=backupVerify($dir,$pass);echo "PASS backup authentication ($n entries)\n";
    [$key,$m]=backupManifest($dir,$pass);
    $db=recoveryJson($dir,$m['database.json'],$key);$cfg=recoveryJson($dir,$m['media-config.json'],$key);
    $mediaKey=base64_decode($cfg['key']??'',true);if($mediaKey===false||strlen($mediaKey)!==32||!is_int($cfg['quota']??null)||$cfg['quota']<1)throw new RuntimeException('Invalid media config');echo "PASS media key and quota metadata\n";
    $users=$db['users']??null;if(!is_array($users)||count($users)!==2)throw new RuntimeException('Invalid users');$names=[];$ids=[];
    foreach($users as $u){$name=$u['username']??'';$id=(int)($u['id']??0);$hash=$u['password_hash']??'';if(!in_array($name,['hoa','huong'],true)||isset($names[$name])||$id<1||isset($ids[$id])||!is_string($hash)||password_get_info($hash)['algo']===null)throw new RuntimeException('Invalid account metadata');$names[$name]=true;$ids[$id]=true;}
    echo "PASS account metadata (2 users)\n";
    $books=$db['shared_books']??null;if(!is_array($books)||!supportedBookSet(array_column($books,'book_id')))throw new RuntimeException('Invalid books');$seen=[];$refs=[];$pages=0;
    foreach($books as $b){$id=$b['book_id']??'';if(!in_array($id,PROANI_BOOK_IDS,true)||isset($seen[$id])||(int)($b['revision']??-1)<0)throw new RuntimeException('Invalid book metadata');$seen[$id]=true;if(isset($b['updated_by'])&&!isset($ids[(int)$b['updated_by']]))throw new RuntimeException('Invalid book author');if($b['content']!==null){$rows=json_decode(bookOpen($id,$b['content'],$mediaKey),true,32,JSON_THROW_ON_ERROR);if(!is_array($rows)||!array_is_list($rows)||!count($rows))throw new RuntimeException('Invalid pages');$pages+=count($rows);recoveryRefs($rows,$refs);if(isset($b['page_versions'])){$versions=json_decode($b['page_versions'],true,16,JSON_THROW_ON_ERROR);if(!is_array($versions)||count($versions)!==count($rows))throw new RuntimeException('Invalid revisions');$pageIds=[];foreach($versions as $v){if(!preg_match('/^[a-f0-9]{32}$/D',$v['id']??'')||isset($pageIds[$v['id']])||!is_int($v['version']??null)||$v['version']<1)throw new RuntimeException('Invalid page revision');$pageIds[$v['id']]=true;}}}}
    echo "PASS book and revision metadata ($pages pages)\n";
    $files=0;foreach($m as $name=>$entry){if(!preg_match('~^media/([a-f0-9]{64})\\.bin$~D',$name,$match))continue;$id=$match[1];$metaName='media/'.$id.'.json';if(!isset($m[$metaName]))throw new RuntimeException('Missing media metadata');$meta=recoveryJson($dir,$m[$metaName],$key);if(!is_int($meta['size']??null)||$meta['size']<1||$meta['size']>104857600||!in_array($meta['mime']??'',mediaTypes(),true))throw new RuntimeException('Invalid media metadata');$out=tmpfile();if(!$out)throw new RuntimeException('Cannot create ciphertext scratch file');try{recoveryEntry($dir,$entry,$key,$out);if(!hash_equals($id,recoveryMediaHash($out,$mediaKey,$meta['size'])))throw new RuntimeException('Original file hash mismatch');}finally{fclose($out);}++$files;}
    foreach($refs as $id=>$unused)if(!isset($m['media/'.$id.'.bin'],$m['media/'.$id.'.json']))throw new RuntimeException('Referenced media missing');
    echo "PASS original media integrity ($files files; ".count($refs)." referenced)\n";
    sodium_memzero($key);sodium_memzero($mediaKey);echo "Recovery audit: 5/5 PASS. No database or active storage changed. Not a live restore.\n";
}catch(Throwable $e){fwrite(STDERR,"FAIL recovery audit: ".($e instanceof RuntimeException?$e->getMessage():'Invalid backup or unsupported data')."\n");exit(1);}
