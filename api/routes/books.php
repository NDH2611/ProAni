<?php
declare(strict_types=1);
require_once __DIR__.'/../core/privacy-access.php';
require_once __DIR__ . '/../core/auth.php';
require_once __DIR__ . '/../core/media.php';
require_once __DIR__ . '/../core/book-crypto.php';
const BOOK_MAX_BYTES = 6291456;
const BOOK_MAX_PAGES = 200;
const WISH_SLOT_COUNT = 63;
function bookMediaValid(mixed $value, bool $audio): bool {
    if (!is_string($value) || strlen($value)>BOOK_MAX_BYTES) return false;
    if(($ref=mediaRef($value))!==null){$m=mediaMeta(mediaConfig(),$ref);return $m!==null&&str_starts_with($m['mime'],$audio?'audio/':'image/');}
    $pos=strpos($value,','); if($pos===false || $pos>120) return false;
    $prefix=substr($value,0,$pos);
    $pattern=$audio ? '~^data:audio/(?:webm|ogg|wav|x-wav|mpeg|mp4|aac|flac|x-m4a|opus)(?:;codecs=[A-Za-z0-9.,_-]+)?;base64$~iD' : '~^data:image/(?:png|jpeg|webp);base64$~iD';
    if(!preg_match($pattern,$prefix)) return false;
    $data=substr($value,$pos+1);return $data!=='' && base64_decode($data,true)!==false;
}
function bookFieldsValid(mixed $row,array $fields): bool {
    if(!is_array($row)||array_is_list($row))return false;
    foreach($row as $key=>$value){
        if(!isset($fields[$key])) return false;
        $kind=$fields[$key];
        if($kind==='image'||$kind==='audio'){if(!bookMediaValid($value,$kind==='audio'))return false;}
        elseif(!is_string($value)||strlen($value)>($kind==='long'?100000:2000))return false;
    }
    foreach($fields as $key=>$kind)if($kind!=='image'&&$kind!=='audio'&&!array_key_exists($key,$row))return false;
    return true;
}
function wishSlotValid(mixed $row): bool {
    if(!bookFieldsValid($row,['left'=>'long','right'=>'long','color'=>'short','original'=>'image']))return false;
    if(strlen($row['left'])>12006||strlen($row['right'])>6000)return false;
    $hasContent=trim($row['left'])!==''||trim($row['right'])!==''||isset($row['original']);
    if($row['color']==='')return !$hasContent;
    return in_array($row['color'],['rose','lilac','mint','gold','sky','peach'],true)
        || preg_match('/^#[0-9a-f]{6}$/iD',$row['color'])===1;
}
function bookRowsValid(string $id,mixed $rows): bool {
    if(!is_array($rows)||!array_is_list($rows)||count($rows)<1||count($rows)>BOOK_MAX_PAGES)return false;
    $album=['date'=>'short','title'=>'short','description'=>'long','image'=>'image'];
    foreach($rows as $row){
        $ok=match($id){
            'art'=>bookFieldsValid($row,['date'=>'short','title'=>'short','message'=>'long','original'=>'image','drawing'=>'image']),
            'wishes'=>wishSlotValid($row),
            'diary'=>bookFieldsValid($row,['left'=>'long','right'=>'long']),
            'voice'=>bookFieldsValid($row,['title'=>'short','author'=>'short','date'=>'short','note'=>'long','audio'=>'audio']),
            'album'=>is_array($row)&&count($row)===2&&bookFieldsValid($row['left']??null,$album)&&bookFieldsValid($row['right']??null,$album),
            default=>false
        };
        if(!$ok)return false;
    }
    return true;
}
// Each existing UI page is a two-sided spread, with one stable ID.
function pageIdValid(mixed $id): bool {return is_string($id)&&preg_match('/^[a-f0-9]{32}$/D',$id)===1;}
function bookSnapshot(string $id,array $row): array {
    $rows=$row['content']===null?null:json_decode(bookOpen($id,$row['content']),true,16,JSON_THROW_ON_ERROR);
    $meta=$row['page_versions']===null?null:json_decode($row['page_versions'],true,16,JSON_THROW_ON_ERROR);
    if($rows!==null&&$meta===null){$meta=[];foreach($rows as $i=>$unused)$meta[]=['id'=>substr(hash('sha256',$id.':'.$row['revision'].':'.$i),0,32),'version'=>1];}
    if($rows!==null&&(!is_array($meta)||count($meta)!==count($rows)))throw new RuntimeException('Invalid page metadata');
    return ['book'=>$id,'revision'=>(int)$row['revision'],'rows'=>$rows,'pages'=>$meta,'updatedAt'=>$row['updated_at']??null];
}
function pageOpsValid(string $id,mixed $ops): bool {
    if(!is_array($ops)||!array_is_list($ops)||count($ops)>BOOK_MAX_PAGES*2)return false;
    $seen=[];
    foreach($ops as $op){
        if(!is_array($op)||!pageIdValid($op['id']??null)||isset($seen[$op['id']])||!is_int($op['version']??null)||$op['version']<0||$op['version']>=2147483647)return false;
        $seen[$op['id']]=true;
        if(($op['action']??null)==='put'){if(count($op)!==4||!bookRowsValid($id,[$op['row']??null]))return false;}
        elseif(($op['action']??null)==='delete'){if(count($op)!==3||$op['version']===0)return false;}
        else return false;
    }return true;
}
// Existing base64 pages remain readable; newly written pages must use quota-checked media.
function pageOpsMediaRefsOnly(array $ops): bool {
    foreach($ops as $op){if($op['action']!=='put')continue;$row=$op['row'];
        foreach(['original','drawing','audio'] as $key)if(isset($row[$key])&&mediaRef($row[$key])===null)return false;
        foreach(['left','right'] as $side)if(is_array($row[$side]??null)&&isset($row[$side]['image'])&&mediaRef($row[$side]['image'])===null)return false;
    }return true;
}
function mergePageOps(array $rows,array $meta,array $ops): array {
    $map=[];foreach($meta as $i=>$m)$map[$m['id']]=['version'=>$m['version'],'row'=>$rows[$i]];
    $conflicts=[];$changed=false;
    // Adds/updates first so replacing the last page with a new page is valid.
    foreach(['put','delete'] as $action)foreach($ops as $op){
        if($op['action']!==$action)continue;
        $key=$op['id'];$current=$map[$key]??null;
        if(($current['version']??0)!==$op['version']){$conflicts[]=$key;continue;}
        if($action==='delete'){
            if(count($map)<=1){$conflicts[]=$key;continue;}unset($map[$key]);$changed=true;
        }else{
            if($current===null&&count($map)>=BOOK_MAX_PAGES){$conflicts[]=$key;continue;}
            $map[$key]=['version'=>$op['version']+1,'row'=>$op['row']];$changed=true;
        }
    }
    $out=[];$versions=[];foreach($map as $key=>$value){$out[]=$value['row'];$versions[]=['id'=>$key,'version'=>$value['version']];}
    return ['rows'=>$out,'pages'=>$versions,'conflicts'=>$conflicts,'changed'=>$changed];
}
function bookGet(string $id): never {
    requireUser();session_write_close();requirePrivacyConsent();
    $stmt=database()->prepare('SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id=?');$stmt->execute([$id]);$row=$stmt->fetch();
    if(!$row&&$id==='wishes')$row=['revision'=>0,'content'=>null,'page_versions'=>null];
    if(!$row)errorResponse('Book unavailable',503);
    successResponse(bookSnapshot($id,$row));
}
function bookSave(string $id): never {
    $uid=requireUser();requireCsrf();session_write_close();requirePrivacyConsent();
    $type=strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]));if($type!=='application/json')errorResponse('JSON required',415);
    if((int)($_SERVER['CONTENT_LENGTH']??0)>BOOK_MAX_BYTES)errorResponse('Book too large',413);
    $raw=file_get_contents('php://input',false,null,0,BOOK_MAX_BYTES+1);
    if($raw===false||strlen($raw)>BOOK_MAX_BYTES)errorResponse('Book too large',413);
    try{$data=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(JsonException $e){errorResponse('Invalid JSON',400);}
    if(!is_array($data))errorResponse('Invalid book data',400);
    // Old tabs must not overwrite a page-aware book. Retain old validation semantics.
    if(array_key_exists('revision',$data)){
        if(count($data)!==2||!is_int($data['revision'])||$data['revision']<0||!bookRowsValid($id,$data['rows']??null))errorResponse('Invalid book data',400);
        errorResponse('Refresh ProAni before saving',409);
    }
    if(count($data)!==2||!is_bool($data['initialize']??null)||!pageOpsValid($id,$data['ops']??null))errorResponse('Invalid page data',400);
    if($id==='wishes'&&array_filter($data['ops'],static fn($op)=>$op['action']==='delete'))errorResponse('Wish slots are fixed',400);
    if(!pageOpsMediaRefsOnly($data['ops']))errorResponse('Upload media before saving',400);
    $pdo=database();$pdo->beginTransaction();
    try{
        if($id==='wishes'&&$data['initialize'])$pdo->exec("INSERT IGNORE INTO shared_books (book_id) VALUES ('wishes')");
        $stmt=$pdo->prepare('SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id=? FOR UPDATE');$stmt->execute([$id]);$row=$stmt->fetch();
        if(!$row){$pdo->rollBack();errorResponse('Book unavailable',503);}
        $snapshot=bookSnapshot($id,$row);
        if($snapshot['rows']===null){
            if(!$data['initialize']||!$data['ops']){$pdo->rollBack();errorResponse('Reload book',409);}
            foreach($data['ops'] as $op)if($op['action']!=='put'||$op['version']!==0){$pdo->rollBack();errorResponse('Invalid initialization',400);}
        }elseif($data['initialize']){$pdo->rollBack();errorResponse('Book already initialized',409);}
        $merged=mergePageOps($snapshot['rows']??[],$snapshot['pages']??[],$data['ops']);
        if($id==='wishes'&&count($merged['rows'])!==WISH_SLOT_COUNT){$pdo->rollBack();errorResponse('Invalid wish slot count',400);}
        if(!$merged['rows']){$pdo->rollBack();errorResponse('Keep at least one page',400);}
        if($merged['changed']){
            $json=json_encode($merged['rows'],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
            if(strlen($json)>BOOK_MAX_BYTES){$pdo->rollBack();errorResponse('Book too large',413);}
            $meta=json_encode($merged['pages'],JSON_THROW_ON_ERROR);
            $update=$pdo->prepare('UPDATE shared_books SET content=?,page_versions=?,revision=revision+1,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE book_id=?');
            $update->execute([bookSeal($id,$json),$meta,$uid,$id]);
            $snapshot['revision']++;
        }
        $snapshot['rows']=$merged['rows'];$snapshot['pages']=$merged['pages'];$snapshot['conflicts']=$merged['conflicts'];
        $pdo->commit();
    }catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
    successResponse($snapshot);
}
