<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
require __DIR__.'/../api/core/privacy.php';
$n=privacyNotice();$old=['1'=>['consent'=>['version'=>'2026-12-06-v1','accepted'=>true,'at'=>'2026-12-06T00:00:00Z'],'requests'=>[]]];
function verify(bool $value,string $name):void {if(!$value)throw new RuntimeException($name);echo "PASS $name\n";}
verify($n['version']==='2026-12-07-v4','new notice version');
verify(str_contains($n['location'],'Tailscale')&&str_contains($n['location'],'Cloudflare')&&str_contains($n['location'],'Windows'),'actual routing disclosed');
verify(str_contains($n['retention'],'chưa tự động xóa'),'backup retention limitation disclosed');
verify(str_contains($n['rights'],'từ chối yêu cầu mới'),'withdrawal limitation disclosed');
verify($old[1]['consent']['version']!==PRIVACY_VERSION,'old consent is not v4');
try{privacyUpdate($old,1,['action'=>'consent','version'=>'2026-12-06-v1','accepted'=>true]);throw new RuntimeException('Old version accepted');}catch(InvalidArgumentException){echo "PASS stale version denied\n";}
$new=privacyUpdate($old,1,['action'=>'consent','version'=>PRIVACY_VERSION,'accepted'=>false]);verify($new[1]['consent']['accepted']===false&&$new[1]['consent']['version']===PRIVACY_VERSION,'explicit withdrawal recorded');
verify(str_contains(implode(' ', $n['data']),'TOTP'),'TOTP processing disclosed');
echo "TOTAL: 8/8 PASS\n";
