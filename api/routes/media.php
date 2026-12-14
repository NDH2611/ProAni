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
    requireUser();session_write_close();$c=mediaConfigForHttp();requirePrivacyConsent($c['key']);$used=mediaUsage($c);$size=filter_var($_GET['size']??0,FILTER_VALIDATE_INT);if($size===false||$size<0||$size>104857600)errorResponse('File too large',413);
    successResponse(['used'=>$used,'quota'=>$c['quota'],'allowed'=>$size===0||mediaFits($c,$size)]);
}
function mediaUploadHandler(): never {
    requireUser();requireCsrf();session_write_close();$c=mediaConfigForHttp();requirePrivacyConsent($c['key']);
    $f=$_FILES['file']??null;if(!is_array($f)||($f['error']??1)!==UPLOAD_ERR_OK||!is_uploaded_file($f['tmp_name']??''))errorResponse('Upload rejected by PHP or missing file',413);
    $path=$f['tmp_name'];$size=filesize($path);$mime=(new finfo(FILEINFO_MIME_TYPE))->file($path);
    $mime=match($mime){'video/webm'=>'audio/webm','application/ogg'=>'audio/ogg','audio/x-wav'=>'audio/wav','audio/x-flac'=>'audio/flac','audio/x-m4a'=>'audio/mp4',default=>$mime};
    if(!in_array($mime,mediaTypes(),true))errorResponse('Unsupported media format',415);
    if(!$size||$size>(str_starts_with($mime,'image/')?52428800:104857600))errorResponse('File too large',413);
    if(str_starts_with($mime,'image/')&&@getimagesize($path)===false)errorResponse('Invalid image',415);
    $id=hash_file('sha256',$path);
    if(!is_string($id))errorResponse('Upload could not be read',422);
    try{
        $deduplicated=mediaSaveUpload($c,$path,$mime,$size,$id);
    }catch(RuntimeException $error){
        error_log('[ProAni Media] '.$error->getMessage());
        errorResponse('Private storage could not save the file',503);
    }
    if($deduplicated===null)errorResponse('Storage quota reached. No upload saved.',507);
    successResponse(['url'=>'api/v1/media/file?id='.$id,'deduplicated'=>$deduplicated]);
}
function mediaAudioRange(?string $header,int $size): ?array {
    if ($header === null || !preg_match('/^bytes=(\d{0,18})-(\d{0,18})$/D', $header, $match)
        || ($match[1] === '' && $match[2] === '')) return null;
    if ($match[1] === '') {
        $suffix = (int)$match[2];
        return $suffix === 0 ? [] : [max(0, $size - $suffix), $size - 1];
    }
    $start = (int)$match[1];
    $end = $match[2] === '' ? $size - 1 : min($size - 1, (int)$match[2]);
    return $start > $end ? [] : [$start, $end];
}

function mediaFileHandler(): never {
    requireUser();
    session_write_close();
    $config=mediaConfigForHttp();
    requirePrivacyConsent($config['key']);
    $id=$_GET['id']??'';
    $meta=is_string($id)?mediaMeta($config,$id):null;
    if(!$meta)errorResponse('Not found',404);
    $size=(int)$meta['size'];
    $audio=str_starts_with($meta['mime'],'audio/');
    $range=$audio?mediaAudioRange($_SERVER['HTTP_RANGE']??null,$size):null;
    header('Accept-Ranges: '.($audio?'bytes':'none'));
    if($range===[]){
        header('Content-Range: bytes */'.$size);
        errorResponse('Invalid media range',416);
    }
    $in=fopen($config['dir'].'/'.$id.'.bin','rb');
    if(!$in)errorResponse('Not found',404);
    try{
        // Verify the complete object before committing headers or streaming, including for seeks.
        mediaDecrypt($in,null,$config['key'],$size,$id);
        rewind($in);
        if(ob_get_level())ob_end_clean();
        header('Content-Type: '.$meta['mime']);
        header('Cache-Control: private, no-store');
        header('X-Content-Type-Options: nosniff');
        if($range!==null){
            [$start,$end]=$range;
            http_response_code(206);
            header("Content-Range: bytes $start-$end/$size");
            header('Content-Length: '.($end-$start+1));
        }else header('Content-Length: '.$size);
        mediaDecrypt($in,fopen('php://output','wb'),$config['key'],$size,null,$range);
    }finally{fclose($in);}
    exit;
}
