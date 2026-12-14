<?php
declare(strict_types=1);
// Local encrypted store. No paid cloud API is enabled by this adapter.
const MEDIA_CHUNK=1048576;
function mediaConfig(): array {
    $root=dirname(__DIR__,2);
    $path=dirname($root,2).'/proani-private/media-config.json';
    if(!is_file($path)||!is_readable($path))throw new RuntimeException('MEDIA_CONFIG_UNREADABLE');
    try{$c=json_decode((string)file_get_contents($path),true,8,JSON_THROW_ON_ERROR);}catch(Throwable){throw new RuntimeException('MEDIA_CONFIG_INVALID');}
    if(!is_array($c)||!is_string($c['key']??null)||!is_string($c['directory']??null))throw new RuntimeException('MEDIA_CONFIG_INVALID');
    $key=base64_decode($c['key'],true);$dir=realpath($c['directory']);
    if($key===false||strlen($key)!==32)throw new RuntimeException('MEDIA_KEY_INVALID');
    if(!$dir||!is_dir($dir)||!is_readable($dir)||!is_writable($dir))throw new RuntimeException('MEDIA_DIRECTORY_UNAVAILABLE');
    if(!is_int($c['quota']??null)||$c['quota']<1)throw new RuntimeException('MEDIA_QUOTA_INVALID');
    if(!function_exists('sodium_crypto_secretstream_xchacha20poly1305_init_push'))throw new RuntimeException('MEDIA_SODIUM_MISSING');
    $doc=realpath((string)($_SERVER['DOCUMENT_ROOT']??''))?:realpath(dirname($root));
    $norm=static fn($p)=>rtrim(strtolower(str_replace('\\','/',$p)),'/');
    if($doc&&($norm($dir)===$norm($doc)||str_starts_with($norm($dir),$norm($doc).'/')))throw new RuntimeException('MEDIA_INSIDE_WEBROOT');
    return ['dir'=>$dir,'key'=>$key,'quota'=>$c['quota']];
}
function mediaTypes(): array{return ['image/png','image/jpeg','image/webp','audio/webm','audio/ogg','audio/wav','audio/mpeg','audio/mp4','audio/aac','audio/flac'];}
function mediaRef(string $v): ?string {return preg_match('~^api/v1/media/file\?id=([a-f0-9]{64})$~D',$v,$m)?$m[1]:null;}
function mediaMeta(array $c,string $id): ?array {
    if(!preg_match('/^[a-f0-9]{64}$/D',$id))return null;
    $p=$c['dir'].'/'.$id.'.json'; if(!is_file($p)||!is_file($c['dir'].'/'.$id.'.bin'))return null;
    if(is_link($p)||is_link($c['dir'].'/'.$id.'.bin')||filesize($p)>4096)return null;
    $m=json_decode((string)file_get_contents($p),true);return mediaMetadataValid($m)?$m:null;
}
function mediaMetadataValid(mixed $m): bool {
    return is_array($m)&&is_string($m['mime']??null)&&in_array($m['mime'],mediaTypes(),true)&&is_int($m['size']??null)&&$m['size']>0&&$m['size']<=(str_starts_with($m['mime'],'image/')?52428800:104857600);
}
function mediaUsage(array $c): int { $n=0;foreach(new DirectoryIterator($c['dir']) as $f)if($f->isFile()&&!$f->isDot())$n+=$f->getSize();return $n; }
function mediaCost(int $n): int {return $n+24+21*(int)ceil($n/MEDIA_CHUNK)+2048;}
function mediaFits(array $c,int $n): bool { $cost=mediaCost($n);$free=disk_free_space($c['dir']);return $free!==false&&$cost<=max(0,$c['quota']-mediaUsage($c))&&$cost<=max(0,$free-1073741824); }
function mediaLock(array $c) {
    // Docker provisions this lock on the container filesystem, outside the media bind mount.
    $configured = getenv('PROANI_MEDIA_LOCK_FILE', true);
    $localLock = $configured !== false && $configured !== '';
    $path = $localLock ? $configured : $c['dir'].'/.lock';
    if (is_link($path) || ($localLock && !is_file($path))) {
        throw new RuntimeException('MEDIA_LOCK_OPEN');
    }
    $file = @fopen($path, $localLock ? 'r+b' : 'c+b');
    if ($file === false) throw new RuntimeException('MEDIA_LOCK_OPEN');
    if (!@flock($file, LOCK_EX)) {
        fclose($file);
        throw new RuntimeException('MEDIA_LOCK_ACQUIRE');
    }
    return $file;
}
function mediaWrite($out,string $v): void {if(fwrite($out,$v)!==strlen($v))throw new RuntimeException('Storage write failed');}
function mediaRead($in,int $n): string { $s='';while(strlen($s)<$n&&!feof($in)){ $b=fread($in,$n-strlen($s));if($b===false||$b==='')break;$s.=$b;}if(strlen($s)!==$n)throw new RuntimeException('Truncated media');return $s; }
function mediaEncrypt($in,$out,string $key,int $size): void {
    [$state,$header]=sodium_crypto_secretstream_xchacha20poly1305_init_push($key);mediaWrite($out,$header);$left=$size;
    while($left>0){$plain=mediaRead($in,min(MEDIA_CHUNK,$left));$left-=strlen($plain);$enc=sodium_crypto_secretstream_xchacha20poly1305_push($state,$plain,'',$left===0?SODIUM_CRYPTO_SECRETSTREAM_XCHACHA20POLY1305_TAG_FINAL:0);mediaWrite($out,pack('N',strlen($enc)).$enc);}
}
function mediaDecrypt($in,$out,string $key,int $size,?string $expectedHash=null, ?array $range=null): void {
    $hash=$expectedHash===null?null:hash_init('sha256');
    $state=sodium_crypto_secretstream_xchacha20poly1305_init_pull(mediaRead($in,24),$key);$left=$size;
    while($left>0){$len=unpack('N',mediaRead($in,4))[1];$expected=min(MEDIA_CHUNK,$left);if($len!==$expected+17)throw new RuntimeException('Invalid chunk');$r=sodium_crypto_secretstream_xchacha20poly1305_pull($state,mediaRead($in,$len));if($r===false)throw new RuntimeException('Media authentication failed');[$plain,$tag]=$r;$left-=strlen($plain);if($tag!==($left===0?SODIUM_CRYPTO_SECRETSTREAM_XCHACHA20POLY1305_TAG_FINAL:0))throw new RuntimeException('Invalid final tag');if($hash!==null)hash_update($hash,$plain);if($out!==null){
        if($range===null)mediaWrite($out,$plain);
        else{
            $chunkStart=$size-$left-strlen($plain);
            $start=max($chunkStart,$range[0]);$end=min($size-$left-1,$range[1]);
            if($start<=$end)mediaWrite($out,substr($plain,$start-$chunkStart,$end-$start+1));
        }
    }}
    if(fread($in,1)!=='')throw new RuntimeException('Trailing media data');
    if($hash!==null&&!hash_equals($expectedHash,hash_final($hash)))throw new RuntimeException('Media identity mismatch');
}

/** Hold the media lock throughout validation of the store state and publication. */
function mediaSaveUpload(array $config, string $path, string $mime, int $size, string $id): ?bool {
    if (!preg_match('/^[a-f0-9]{64}$/D', $id) || !mediaMetadataValid(['mime'=>$mime,'size'=>$size])) {
        throw new InvalidArgumentException('Invalid validated media');
    }
    $lock = $in = $out = null;
    $root = $config['dir'].'/'.$id;
    $target = $root.'.bin';
    $meta = $root.'.json';
    $staging = $root.'.part';
    $metaStaging = $root.'.json.part';
    $wroteBinary = $wroteStaging = $wroteMetaStaging = $committed = false;
    $stage = 'LOCK';
    try {
        $lock = mediaLock($config);
        $stage = 'CHECK';
        clearstatcache();
        if (mediaMeta($config, $id) !== null) return true;
        if (is_link($target) || is_link($meta) || is_link($staging) || is_link($metaStaging) ||
            file_exists($meta) || file_exists($staging) || file_exists($metaStaging)) {
            throw new RuntimeException('Incomplete media object');
        }

        $existingBinary = is_file($target);
        if (!mediaFits($config, $existingBinary ? 0 : $size)) return null;
        if ($existingBinary) {
            // Recover metadata only when the complete ciphertext authenticates
            // and decrypts to the exact same bytes as the validated upload.
            $stage = 'RECOVER';
            $in = fopen($target,'rb');
            if (!$in) throw new RuntimeException('Cannot read the existing object');
            mediaDecrypt($in,null,$config['key'],$size,$id);
            fclose($in);
            $in = null;
        } else {
            $stage = 'ENCRYPT';
            $in = fopen($path,'rb');
            $out = fopen($staging,'xb');
            $wroteStaging = is_resource($out);
            if (!$in || !$out) throw new RuntimeException('Cannot open media streams');
            mediaEncrypt($in,$out,$config['key'],$size);
            if (!fflush($out)) throw new RuntimeException('Cannot flush encrypted media');
            fclose($out);
            $out = null;
            fclose($in);
            $in = null;
        }

        $stage = 'METADATA';
        $out = fopen($metaStaging,'xb');
        $wroteMetaStaging = is_resource($out);
        if (!$out) throw new RuntimeException('Cannot stage metadata');
        mediaWrite($out,json_encode(['mime'=>$mime,'size'=>$size],JSON_THROW_ON_ERROR));
        if (!fflush($out)) throw new RuntimeException('Cannot flush metadata');
        fclose($out);
        $out = null;
        if (!$existingBinary) {
            $stage = 'PUBLISH_BINARY';
            if (!rename($staging,$target)) throw new RuntimeException('Cannot publish encrypted media');
            $wroteBinary = true;
            $wroteStaging = false;
        }
        $stage = 'PUBLISH_METADATA';
        if (!rename($metaStaging,$meta)) throw new RuntimeException('Cannot publish metadata');
        $wroteMetaStaging = false;
        $committed = true;
        return $existingBinary;
    } catch (Throwable $exception) {
        $code = 'MEDIA_UPLOAD_'.$stage;
        if ($stage === 'LOCK' && in_array($exception->getMessage(), ['MEDIA_LOCK_OPEN', 'MEDIA_LOCK_ACQUIRE'], true)) {
            $code .= $exception->getMessage() === 'MEDIA_LOCK_OPEN' ? '_OPEN' : '_ACQUIRE';
        }
        throw new RuntimeException($code,0,$exception);
    } finally {
        if (is_resource($in)) fclose($in);
        if (is_resource($out)) fclose($out);
        if ($wroteStaging && !@unlink($staging)) error_log('[ProAni Media] MEDIA_UPLOAD_CLEANUP_STAGING');
        if ($wroteMetaStaging && !@unlink($metaStaging)) error_log('[ProAni Media] MEDIA_UPLOAD_CLEANUP_METADATA');
        if ($wroteBinary && !$committed && !@unlink($target)) error_log('[ProAni Media] MEDIA_UPLOAD_CLEANUP_BINARY');
        if (is_resource($lock)) fclose($lock);
    }
}
