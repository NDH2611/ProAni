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
$a=sessionHandle();$b=sessionHandle();$tokenA=$tokenB=null;
try{
 foreach(['art','diary','album','voice'] as $id){[$c]=req($a,'books/'.$id);check('Unauthenticated '.$id.' 401',$c===401);}
 $tokenA=login($a,'hoa');$tokenB=login($b,'huong');check('Both accounts authenticated',true);
 foreach(['art','diary','album','voice'] as $id){[$c,$j]=req($a,'books/'.$id);[$d,$k]=req($b,'books/'.$id);$x=$j['data']??null;$y=$k['data']??null;check('Shared read '.$id,$c===200&&$d===200&&($x['book']??null)===$id&&$x===$y);}
 [$c]=req($a,'books/diary',['revision'=>0,'rows'=>[]]);check('Missing CSRF 403',$c===403);
 [$c]=req($a,'books/diary',['revision'=>0,'rows'=>[]],$tokenA);check('Invalid content 400',$c===400);
 // Impossible revision: verifies real HTTP conflict without writing personal data.
 [$c]=req($a,'books/diary',['revision'=>2147483646,'rows'=>[['left'=>'test','right'=>'']]],$tokenA);check('Stale revision 409',$c===409);
 [$c]=req($b,'books/unknown');check('Unknown book 404',$c===404);
}catch(Throwable $e){fwrite(STDERR,($e instanceof RuntimeException?$e->getMessage():'Unexpected test error')."\n");}
finally{foreach([[$a,$tokenA],[$b,$tokenB]] as [$ch,$token]){if($token!==null){try{req($ch,'auth/logout',[],$token);}catch(Throwable $e){}}curl_close($ch);}}
foreach($results as $n=>$ok)echo ($ok?'PASS':'FAIL')." $n\n";$n=count(array_filter($results));echo "Books HTTP passed: $n/13\n";exit($n===13&&count($results)===13?0:1);
