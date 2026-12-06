<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require_once __DIR__.'/../api/core/book-crypto.php';
require_once __DIR__.'/../api/core/database.php';
function lifecycleRefs(mixed $v,array &$refs,int &$legacy): void {
    if(is_array($v)){foreach($v as $x)lifecycleRefs($x,$refs,$legacy);return;}
    if(!is_string($v))return;
    if(($id=mediaRef($v))!==null)$refs[$id]=($refs[$id]??0)+1;
    elseif(preg_match('~^data:(?:image|audio)/~i',$v))++$legacy;
}
function lifecycleBooks(array $rows,string $key): array {
    $refs=[];$legacy=0;$books=[];
    foreach($rows as $r){$id=$r['book_id'];if(isset($books[$id]))throw new RuntimeException('Duplicate book');$content=$r['content']===null?null:json_decode(bookOpen($id,$r['content'],$key),true,32,JSON_THROW_ON_ERROR);
        if($content!==null&&(!is_array($content)||!array_is_list($content)))throw new RuntimeException('Invalid book');
        lifecycleRefs($content,$refs,$legacy);$books[$id]=['rows'=>$content,'revision'=>(int)$r['revision'],'pages'=>$r['page_versions']===null?null:json_decode($r['page_versions'],true,32,JSON_THROW_ON_ERROR)];}
    $ids=array_keys($books);sort($ids);if($ids!==['album','art','diary','voice'])throw new RuntimeException('Unexpected book set');return [$books,$refs,$legacy];
}
function lifecycleInventory(array $c,array $refs): array {
    $pairs=[];$unexpected=0;$bytes=0;
    foreach(new DirectoryIterator($c['dir']) as $f){if($f->isDot()||$f->getFilename()==='.lock')continue;if($f->isLink()||!$f->isFile()||!preg_match('/^([a-f0-9]{64})\.(bin|json)$/D',$f->getFilename(),$m)){++$unexpected;continue;}$pairs[$m[1]][$m[2]]=true;$bytes+=$f->getSize();}
    $valid=[];$unreferenced=0;$recent=0;$bad=0;$missing=0;$now=time();
    foreach($pairs as $id=>$pair){if(!isset($pair['bin'],$pair['json'])||!($meta=mediaMeta($c,$id))){++$bad;continue;}$valid[$id]=$meta;if(!isset($refs[$id])){++$unreferenced;if(max(filemtime($c['dir'].'/'.$id.'.bin'),filemtime($c['dir'].'/'.$id.'.json'))>$now-7*86400)++$recent;}}
    foreach($refs as $id=>$n)if(!isset($valid[$id]))++$missing;
    return ['valid'=>$valid,'summary'=>['objects'=>count($valid),'referenced'=>count($refs),'unreferenced'=>$unreferenced,'recentUnreferenced'=>$recent,'olderUnreferenced'=>$unreferenced-$recent,'invalidPairs'=>$bad,'unexpectedEntries'=>$unexpected,'missingReferences'=>$missing,'pairedBytes'=>$bytes]];
}
function lifecycleVerify(array $c,string $id,array $meta,$out=null): void {
    $in=fopen($c['dir'].'/'.$id.'.bin','rb');if(!$in)throw new RuntimeException('Cannot open media');try{mediaDecrypt($in,$out,$c['key'],$meta['size'],$id);}finally{fclose($in);}
}
function lifecycleDestination(string $p,array $c): string {
    $parent=realpath(dirname($p));$name=basename($p);if(!$parent||!preg_match('/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,100}$/D',$name)||str_ends_with($name,'.'))throw new RuntimeException('Invalid export path');
    $p=$parent.DIRECTORY_SEPARATOR.$name;$norm=fn($v)=>rtrim(strtolower(str_replace('\\','/',$v)),'/');$n=$norm($p);
    foreach([dirname(__DIR__,2),dirname($c['dir']),$c['dir']] as $protected){$q=$norm($protected);if($n===$q||str_starts_with($n,$q.'/'))throw new RuntimeException('Export must be outside web and private storage directories');}
    if(file_exists($p)||is_link($p))throw new RuntimeException('Destination already exists');return $p;
}
function lifecycleExport(array $c,array $books,array $refs,array $inv,string $dest): void {
    $dest=lifecycleDestination($dest,$c);$need=0;foreach($refs as $id=>$count)$need+=$inv['valid'][$id]['size'];$json=json_encode($books,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);$free=disk_free_space(dirname($dest));if($free===false||$free<$need+strlen($json)+1073741824)throw new RuntimeException('Insufficient export space');
    if(!mkdir($dest,0700))throw new RuntimeException('Cannot create export');$created=[];
    try{if(!mkdir($dest.'/media',0700))throw new RuntimeException('Cannot create media folder');$manifest=[];
        foreach($refs as $id=>$count){$meta=$inv['valid'][$id];$ext=['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp','audio/webm'=>'webm','audio/ogg'=>'ogg','audio/wav'=>'wav','audio/mpeg'=>'mp3','audio/mp4'=>'m4a','audio/aac'=>'aac','audio/flac'=>'flac'][$meta['mime']];$name=$id.'.'.$ext;$path=$dest.'/media/'.$name;$out=fopen($path,'xb');if(!$out)throw new RuntimeException('Cannot create export file');$created[]=$path;try{chmod($path,0600);lifecycleVerify($c,$id,$meta,$out);}finally{fclose($out);}if(!hash_equals($id,hash_file('sha256',$path)))throw new RuntimeException('Export hash mismatch');$manifest[$id]=$meta+['references'=>$count,'path'=>'media/'.$name];}
        foreach(['books.json'=>$json,'manifest.json'=>json_encode(['version'=>1,'media'=>$manifest],JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT)] as $name=>$data){$path=$dest.'/'.$name;$out=fopen($path,'xb');if(!$out)throw new RuntimeException('Cannot create export metadata');$created[]=$path;try{chmod($path,0600);mediaWrite($out,$data);}finally{fclose($out);}}
    }catch(Throwable $e){foreach($created as $p)if(is_file($p))unlink($p);if(is_dir($dest.'/media'))rmdir($dest.'/media');rmdir($dest);throw $e;}
}
if(realpath($_SERVER['SCRIPT_FILENAME']??'')!==__FILE__)return;
try{$mode=$argv[1]??'audit';if(!in_array($mode,['audit','verify','export'],true))throw new RuntimeException('Invalid mode');$c=mediaConfig();$lock=mediaLock($c);
    try{[$books,$refs,$legacy]=lifecycleBooks(database()->query('SELECT book_id,revision,content,page_versions FROM shared_books')->fetchAll(),$c['key']);$inv=lifecycleInventory($c,$refs);$s=$inv['summary'];$s['legacyInlineValues']=$legacy;echo json_encode($s,JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR)."\n";
        if($s['invalidPairs']||$s['unexpectedEntries']||$s['missingReferences'])throw new RuntimeException('Inventory requires review');
        if($mode==='verify'||$mode==='export'){foreach($inv['valid'] as $id=>$meta)lifecycleVerify($c,$id,$meta);echo 'PASS original hashes ('.count($inv['valid'])." objects)\n";}
        if($mode==='export'){if($legacy)throw new RuntimeException('Legacy inline media needs migration before full export');lifecycleExport($c,$books,$refs,$inv,$argv[2]??'');echo "PASS shared export (plaintext, keep private)\n";}
        echo "PASS lifecycle $mode; no active data deleted or modified\n";
    }finally{flock($lock,LOCK_UN);fclose($lock);}
}catch(Throwable $e){fwrite(STDERR,"FAIL lifecycle: ".($e instanceof RuntimeException?$e->getMessage():'operation failed')."\n");exit(1);}
