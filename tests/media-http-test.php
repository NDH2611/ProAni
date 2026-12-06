<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
$input=json_decode((string)fgets(STDIN),true);
if(!is_array($input)||!preg_match('/^[0-9]{8}$/D',(string)($input['date']??''))||!preg_match('/^[0-9]{6}$/D',(string)($input['hoa']??''))||!preg_match('/^[0-9]{6}$/D',(string)($input['huong']??''))){fwrite(STDERR,"Use test-books.ps1.\n");exit(2);}
$base='http://localhost/ProAni/api/v1/';$results=[];
function check(string $name,bool $ok):void{global $results;$results[$name]=$ok;}
function req($ch,string $path,?array $body=null,?string $token=null):array{global $base;$headers=['Accept: application/json'];if($body!==null){$headers[]='Content-Type: application/json';if($token!==null)$headers[]='X-CSRF-Token: '.$token;}curl_setopt_array($ch,[CURLOPT_URL=>$base.$path,CURLOPT_CUSTOMREQUEST=>$body===null?'GET':'POST',CURLOPT_HTTPHEADER=>$headers,CURLOPT_POSTFIELDS=>$body===null?null:json_encode($body),CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>20,CURLOPT_FOLLOWLOCATION=>false]);$raw=curl_exec($ch);$code=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);if($code===429)throw new RuntimeException('BLOCKED by rate limit; wait five minutes.');return [$code,json_decode((string)$raw,true)];}
function login($ch,string $name):string{global $input;[$c,$j]=req($ch,'auth/csrf');$token=$j['data']['csrf']??'';if($c!==200||strlen($token)!==64)throw new RuntimeException('CSRF bootstrap failed');[$c]=req($ch,'auth/date',['date'=>$input['date']],$token);if($c!==200)throw new RuntimeException('Date login failed');[$c,$j]=req($ch,'auth/login',['username'=>$name,'password'=>$input[$name]],$token);if($c!==200||($j['data']['username']??'')!==$name)throw new RuntimeException('Account login failed');return $j['data']['csrf'];}
function sessionHandle(){ $ch=curl_init();curl_setopt($ch,CURLOPT_COOKIEFILE,'');return $ch; }
require __DIR__.'/../api/core/media.php';
$a=sessionHandle();$b=sessionHandle();$tokenA=$tokenB=null;$fixture=null;$created=null;
try{
 foreach(['art','diary','album','voice'] as $id){[$c]=req($a,'books/'.$id);check('Unauthenticated '.$id.' 401',$c===401);}
 $tokenA=login($a,'hoa');$tokenB=login($b,'huong');check('Both accounts authenticated',true);
 foreach(['art','diary','album','voice'] as $id){[$c,$j]=req($a,'books/'.$id);[$d,$k]=req($b,'books/'.$id);$x=$j['data']??null;$y=$k['data']??null;check('Shared read '.$id,$c===200&&$d===200&&($x['book']??null)===$id&&$x===$y);}
 [$c]=req($a,'books/diary',['revision'=>0,'rows'=>[]]);check('Missing CSRF 403',$c===403);
 [$c]=req($a,'books/diary',['revision'=>0,'rows'=>[]],$tokenA);check('Invalid content 400',$c===400);
 // Impossible revision: verifies real HTTP conflict without writing personal data.
 [$c]=req($a,'books/diary',['revision'=>2147483646,'rows'=>[['left'=>'test','right'=>'']]],$tokenA);check('Stale revision 409',$c===409);
 [$c]=req($b,'books/unknown');check('Unknown book 404',$c===404);
 // Unique tiny PNG; only this test-owned object is removed after the test.
 [$c]=req(sessionHandle(),'media/quota');check('Media quota requires login',$c===401);
 [$c,$j]=req($a,'media/quota?size=128');echo 'DIAG authenticated quota HTTP '.$c.PHP_EOL;check('Authenticated quota available',$c===200&&is_bool($j['data']['allowed']??null));
 $png=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aIu8AAAAASUVORK5CYII=');
 $tag='tEXt'.'test'.chr(0).bin2hex(random_bytes(16));$png=substr($png,0,-12).pack('N',strlen($tag)-4).$tag.pack('N',crc32($tag)).substr($png,-12);
 $fixture=tempnam(sys_get_temp_dir(),'proani-media-');file_put_contents($fixture,$png);$hash=hash('sha256',$png);
 $send=static function($ch,$token,$file)use($base){curl_setopt_array($ch,[CURLOPT_URL=>$base.'media/upload',CURLOPT_CUSTOMREQUEST=>'POST',CURLOPT_HTTPHEADER=>['X-CSRF-Token: '.$token],CURLOPT_POSTFIELDS=>['file'=>new CURLFile($file,'image/png','test.png')],CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>30]);$raw=curl_exec($ch);return [(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE),json_decode((string)$raw,true)];};
 [$c,$j]=$send($a,'',$fixture);check('Upload without CSRF rejected',$c===403);
 [$c,$j]=$send($a,$tokenA,$fixture);$url=$j['data']['url']??'';if($c===200&&($j['data']['deduplicated']??true)===false&&$url==='api/v1/media/file?id='.$hash)$created=$hash;
 echo 'DIAG original PNG upload HTTP '.$c.PHP_EOL;check('Original PNG upload',$c===200&&$created===$hash);
 if($created!==null){
  [$c,$j]=$send($a,$tokenA,$fixture);check('Identical file deduplicated',$c===200&&($j['data']['deduplicated']??false)&&($j['data']['url']??'')===$url);
  curl_setopt_array($b,[CURLOPT_URL=>$base.'media/file?id='.$hash,CURLOPT_CUSTOMREQUEST=>'GET',CURLOPT_POSTFIELDS=>null,CURLOPT_HTTPHEADER=>[],CURLOPT_RETURNTRANSFER=>true]);$raw=curl_exec($b);check('Second account receives exact original',(int)curl_getinfo($b,CURLINFO_RESPONSE_CODE)===200&&is_string($raw)&&hash('sha256',$raw)===$hash);
  $guest=sessionHandle();[$c]=req($guest,'media/file?id='.$hash);check('Guest cannot read original',$c===401);curl_close($guest);
 }

}catch(Throwable $e){fwrite(STDERR,($e instanceof RuntimeException?$e->getMessage():'Unexpected test error')."\n");}
finally{if($fixture!==null)unlink($fixture);if($created!==null){try{$config=mediaConfig();$lock=mediaLock($config);try{unlink($config['dir'].'/'.$created.'.json');unlink($config['dir'].'/'.$created.'.bin');}finally{flock($lock,LOCK_UN);fclose($lock);}}catch(Throwable $e){fwrite(STDERR,"Test fixture cleanup failed.\n");}}foreach([[$a,$tokenA],[$b,$tokenB]] as [$ch,$token]){if($token!==null){try{req($ch,'auth/logout',[],$token);}catch(Throwable $e){}}curl_close($ch);}}
foreach($results as $n=>$ok)echo ($ok?'PASS':'FAIL')." $n\n";$n=count(array_filter($results));echo "Books + media HTTP passed: $n/20\n";exit($n===20&&count($results)===20?0:1);
