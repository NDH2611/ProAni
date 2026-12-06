<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
$input=json_decode((string)fgets(STDIN),true);
if(!is_array($input)||!preg_match('/^[0-9]{8}$/D',(string)($input['date']??''))||!preg_match('/^[0-9]{6}$/D',(string)($input['hoa']??''))||!preg_match('/^[0-9]{6}$/D',(string)($input['huong']??''))){fwrite(STDERR,"Use tests/test-auth.ps1 to supply credentials securely.\n");exit(2);}
// Read-only preflight: the full suite needs six reserved attempts. Never reset the limiter.
try {
 require_once __DIR__.'/../api/core/database.php';
 $row=database()->query("SELECT window_start,attempts FROM auth_rate_limit WHERE bucket='login-global'")->fetch();
 if($row && time()-(int)$row['window_start']<300 && (int)$row['attempts']>6){
  $wait=max(1,300-(time()-(int)$row['window_start']));
  fwrite(STDERR,"BLOCKED: authentication test needs six attempts; retry after $wait seconds. No requests sent.\n");exit(3);
 }
} catch(Throwable $e){fwrite(STDERR,"Rate-limit preflight unavailable. Check database.\n");exit(2);}
$base='http://localhost/ProAni/api/v1/auth/';
$ch=curl_init();curl_setopt_array($ch,[CURLOPT_COOKIEFILE=>'',CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false]);
function req(string $path,string $method='GET',?array $data=null,?string $csrf=null):array{
 global $ch,$base; $headers=['Accept: application/json'];if($method==='POST'){$headers[]='Content-Type: application/json';if($csrf!==null)$headers[]='X-CSRF-Token: '.$csrf;}
 curl_setopt_array($ch,[CURLOPT_URL=>$base.$path,CURLOPT_CUSTOMREQUEST=>$method,CURLOPT_HTTPHEADER=>$headers,CURLOPT_POSTFIELDS=>$method==='POST'?json_encode($data??(object)[]):null]);
 $hashTiming='';curl_setopt($ch,CURLOPT_HEADERFUNCTION,static function($ch,$line)use(&$hashTiming){if(preg_match('/^Server-Timing:\s*auth_verify;dur=([0-9.]+);desc="(sodium|native)"/i',$line,$m))$hashTiming=sprintf(' | hash %s %s ms',$m[2],$m[1]);return strlen($line);});
 $body=curl_exec($ch);$code=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE); printf("TIMING %-7s %-8s HTTP %d %.0f ms%s\n",$method,$path,$code,curl_getinfo($ch,CURLINFO_TOTAL_TIME)*1000,$hashTiming); if($code===429) throw new RuntimeException('Rate limit active; retry after five minutes.',429);
 return [$code,json_decode((string)$body,true),curl_getinfo($ch,CURLINFO_COOKIELIST)];
}
$blocked=false;$r=[];function check(string $name,bool $ok):void{global $r;$r[$name]=$ok;}
function csrf():array{[$code,$json,$cookies]=req('csrf');$token=$json['data']['csrf']??'';if($code!==200||strlen($token)!==64)throw new RuntimeException('CSRF bootstrap failed');return [$token,$cookies];}
try{
 [$code]=req('me');check('Unauthenticated me 401',$code===401);
 [$token,$old]=csrf();check('CSRF bootstrap',true);
 $cred=['username'=>'hoa','password'=>$input['hoa']];
 [$code]=req('date','POST',['date'=>$input['date']]);check('Date missing CSRF 403',$code===403);
 [$code]=req('login','POST',$cred,$token);check('PIN without verified date 409',$code===409);
 [$code]=req('date','POST',['date'=>'123'],$token);check('Invalid date format 400',$code===400);
 $badDate=$input['date']==='01012000'?'02012000':'01012000';
 [$code]=req('date','POST',['date'=>$badDate],$token);check('Wrong date 401',$code===401);
 [$code]=req('login','POST',$cred,$token);check('Wrong date does not unlock PIN 409',$code===409);
 [$code,$j]=req('date','POST',['date'=>$input['date']],$token);check('Correct date 200',$code===200&&($j['data']['verified']??false)===true);
 [$code]=req('me');check('Date alone not authenticated 401',$code===401);
 foreach(['12345','1234567','12a456'] as $i=>$pin){[$code]=req('login','POST',['username'=>'hoa','password'=>$pin],$token);check('Invalid PIN format '.($i+1).' 400',$code===400);}
 $bad=$cred;$bad['password']=$cred['password']==='000000'?'000001':'000000';[$code]=req('login','POST',$bad,$token);check('Wrong PIN 401',$code===401);
 [$code,$j,$cookies]=req('login','POST',$cred,$token);check('Valid account login',$code===200&&($j['data']['username']??'')==='hoa');check('Session regenerated',$code===200&&$cookies!==$old);$token=$j['data']['csrf']??'';
 [$code,$j]=req('me');check('Authenticated me',$code===200&&($j['data']['username']??'')==='hoa');
 [$code]=req('logout','POST',null,'bad');check('Logout invalid CSRF 403',$code===403);
 [$code]=req('logout','POST',null,$token);check('Logout 200',$code===200);
 [$code]=req('me');check('Session revoked',$code===401);
 [$token]=csrf();[$code]=req('login','POST',['username'=>'huong','password'=>$input['huong']],$token);check('Second account also needs date',$code===409);
 [$code]=req('date','POST',['date'=>$input['date']],$token);check('Second date verified',$code===200);
 [$code,$j]=req('login','POST',['username'=>'huong','password'=>$input['huong']],$token);check('Second account login',$code===200&&($j['data']['username']??'')==='huong');
 [$code]=req('logout','POST',null,$j['data']['csrf']??'');check('Second account logout',$code===200);
}catch(Throwable $e){$blocked=$e->getCode()===429;if(!$blocked)check('Suite completed',false);fwrite(STDERR,($e instanceof RuntimeException?$e->getMessage():'Unexpected test error')."\n");}
foreach($r as $name=>$ok)echo ($ok?'PASS':'FAIL')."  $name\n";$passed=count(array_filter($r));echo "Auth passed: $passed/23\nFailed or not run: ".(23-$passed)."\n";if($blocked){echo "BLOCKED: remaining cases not run.\n";exit(3);}exit($passed===23&&count($r)===23?0:1);
