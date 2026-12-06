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
 foreach(['notice','state'] as $path){[$c]=req($a,'privacy/'.$path);check('Guest '.$path.' denied',$c===401);}
 foreach(['state','export'] as $path){[$c]=req($a,'privacy/'.$path,[]);check('Guest POST '.$path.' denied',$c===401);}
 $tokenA=login($a,'hoa');$tokenB=login($b,'huong');check('Both accounts authenticated',true);
 [$c,$j]=req($a,'privacy/notice');check('Notice version',$c===200&&isset($j['data']['version']));
 [$c,$j]=req($a,'privacy/state');[$d,$k]=req($b,'privacy/state');check('Private state readable',$c===200&&$d===200&&array_key_exists('consent',$j['data']??[])&&array_key_exists('consent',$k['data']??[]));
 [$c]=req($a,'privacy/state',['action'=>'request','type'=>'delete']);check('Missing CSRF denied',$c===403);
 [$c]=req($a,'privacy/state',['action'=>'request','type'=>'delete','uid'=>2],$tokenA);check('Forged identity denied',$c===400);
 [$c]=req($a,'privacy/export',['scope'=>'shared-books']);check('Export requires CSRF',$c===403);
 [$c]=req($a,'privacy/export',['scope'=>'all'], $tokenA);check('Invalid export scope denied',$c===400);
 [$c,$j]=req($a,'privacy/export',['scope'=>'shared-books'],$tokenA);check('Shared JSON export',$c===200&&count($j['data']['books']??[])===4&&!isset($j['data']['users']));
}catch(Throwable $e){fwrite(STDERR,"Privacy HTTP test failed. Check server or login rate limit.\n");}
finally{foreach([[$a,$tokenA],[$b,$tokenB]] as [$ch,$token]){if($token!==null){try{req($ch,'auth/logout',[],$token);}catch(Throwable $e){}}curl_close($ch);}}
foreach($results as $name=>$ok)echo ($ok?'PASS':'FAIL')." $name\n";$n=count(array_filter($results));echo "Privacy HTTP: $n/12 PASS\n";exit($n===12&&count($results)===12?0:1);
