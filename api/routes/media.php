<?php
declare(strict_types=1);
require_once __DIR__.'/../core/privacy-access.php';
require_once __DIR__.'/../core/auth.php';
require_once __DIR__.'/../core/media.php';
function mediaConfigForHttp(): array {
    try{return mediaConfig();}catch(Throwable $e){
        $code=$e->getMessage();
        if(!preg_match('/^MEDIA_[A-Z_]+$/D',$code))$code='MEDIA_CONFIG_CHECK_FAILED';
        error_log('[ProAni Media] '.$code);
        errorResponse('Private storage unavailable',503);
    }
}
function mediaQuotaHandler(): never {
    requireUser();session_write_close();requirePrivacyConsent();$c=mediaConfigForHttp();$used=mediaUsage($c);$size=filter_var($_GET['size']??0,FILTER_VALIDATE_INT);if($size===false||$size<0||$size>104857600)errorResponse('File too large',413);
    successResponse(['used'=>$used,'quota'=>$c['quota'],'allowed'=>$size===0||mediaFits($c,$size)]);
}
function mediaUploadHandler(): never {
    requireUser();requireCsrf();session_write_close();requirePrivacyConsent();$c=mediaConfigForHttp();
    $f=$_FILES['file']??null;if(!is_array($f)||($f['error']??1)!==UPLOAD_ERR_OK||!is_uploaded_file($f['tmp_name']??''))errorResponse('Upload rejected by PHP or missing file',413);
    $path=$f['tmp_name'];$size=filesize($path);$mime=(new finfo(FILEINFO_MIME_TYPE))->file($path);
    $mime=match($mime){'video/webm'=>'audio/webm','application/ogg'=>'audio/ogg','audio/x-wav'=>'audio/wav','audio/x-flac'=>'audio/flac','audio/x-m4a'=>'audio/mp4',default=>$mime};
    if(!in_array($mime,mediaTypes(),true))errorResponse('Unsupported media format',415);
    if(!$size||$size>(str_starts_with($mime,'image/')?52428800:104857600))errorResponse('File too large',413);
    if(str_starts_with($mime,'image/')&&getimagesize($path)===false)errorResponse('Invalid image',415);
    $id=hash_file('sha256',$path);$lock=mediaLock($c);$tmp=$c['dir'].'/'.$id.'.part';$target=$c['dir'].'/'.$id.'.bin';$meta=$c['dir'].'/'.$id.'.json';
    try{
        if(mediaMeta($c,$id)!==null){$result=['url'=>'api/v1/media/file?id='.$id,'deduplicated'=>true];}
        else{
            if(!mediaFits($c,$size)){flock($lock,LOCK_UN);fclose($lock);errorResponse('Storage quota reached. No upload saved.',507);}
            if(file_exists($target)||file_exists($meta)||file_exists($tmp))throw new RuntimeException('Incomplete media object; administrator review required');
            $in=fopen($path,'rb');$out=fopen($tmp,'xb');try{mediaEncrypt($in,$out,$c['key'],$size);}finally{fclose($in);fclose($out);}
            if(!rename($tmp,$target))throw new RuntimeException('Media publish failed');
            if(file_put_contents($meta,json_encode(['mime'=>$mime,'size'=>$size],JSON_THROW_ON_ERROR),LOCK_EX)===false)throw new RuntimeException('Metadata write failed');
            $result=['url'=>'api/v1/media/file?id='.$id,'deduplicated'=>false];
        }
    }catch(Throwable $e){if(is_file($tmp))unlink($tmp);throw $e;}finally{if(is_resource($lock)){flock($lock,LOCK_UN);fclose($lock);}}
    successResponse($result);
}
function mediaFileHandler(): never {
    requireUser();session_write_close();requirePrivacyConsent();$c=mediaConfigForHttp();$id=$_GET['id']??'';if(!is_string($id))errorResponse('Not found',404);$m=mediaMeta($c,$id);if(!$m)errorResponse('Not found',404);
    // Authenticate the complete object before emitting any bytes. Verify first, then stream; no plaintext download temp file.
    $in=fopen($c['dir'].'/'.$id.'.bin','rb');
    try{mediaDecrypt($in,null,$c['key'],(int)$m['size'],$id);rewind($in);if(ob_get_level())ob_end_clean();header('Content-Type: '.$m['mime']);header('Content-Length: '.$m['size']);header('Cache-Control: private, no-store');header('X-Content-Type-Options: nosniff');header('Accept-Ranges: none');mediaDecrypt($in,fopen('php://output','wb'),$c['key'],(int)$m['size']);}finally{fclose($in);}exit;
}
