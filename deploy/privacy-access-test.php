<?php
declare(strict_types=1);
require __DIR__.'/../api/core/privacy.php';
function check($v,$n){if(!$v)throw new RuntimeException($n);echo "PASS $n\n";}
$ids=[1,2];$s=[];$agree=fn($s,$u,$a)=>privacyUpdate($s,$u,['action'=>'consent','version'=>PRIVACY_VERSION,'accepted'=>$a]);
check(!privacySharedAllowed($s,$ids),'no consent denied');$s=$agree($s,1,true);check(!privacySharedAllowed($s,$ids),'one consent denied');$s=$agree($s,2,true);check(privacySharedAllowed($s,$ids),'both current consents allowed');check(!privacySharedAllowed($s,[1,1]),'duplicate identity denied');check(!privacySharedAllowed($s,[1,3]),'other identity denied');$s[2]['consent']['version']='old';check(!privacySharedAllowed($s,$ids),'stale consent denied');$s=$agree($s,2,true);$s=$agree($s,1,false);check(!privacySharedAllowed($s,$ids),'withdrawal denies both');$s=$agree($s,1,true);check(privacySharedAllowed($s,$ids),'explicit renewed consent allowed');echo "TOTAL: 8/8 PASS\n";
