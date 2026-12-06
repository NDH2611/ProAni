<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require __DIR__.'/../api/core/book-crypto.php';
require __DIR__.'/../api/core/security.php';
$checks=[];function t(string $n,bool $v):void{global $checks;$checks[$n]=$v;}
function rejects(callable $f):bool{try{$f();return false;}catch(Throwable){return true;}}
$k=random_bytes(32);$plain='[{"left":"Tiếng Việt ♥ private diary","right":""}]';$sealed=bookSeal('diary',$plain,$k);
t('Book roundtrip',bookOpen('diary',$sealed,$k)===$plain);t('Plaintext not stored',!str_contains($sealed,'private diary'));t('Random nonce',bookSeal('diary',$plain,$k)!==$sealed);t('Wrong key rejected',rejects(fn()=>bookOpen('diary',$sealed,random_bytes(32))));t('Wrong book rejected',rejects(fn()=>bookOpen('art',$sealed,$k)));$raw=base64_decode(substr($sealed,strlen(BOOK_CIPHER_PREFIX)));$raw[30]=chr(ord($raw[30])^1);t('Tamper rejected',rejects(fn()=>bookOpen('diary',BOOK_CIPHER_PREFIX.base64_encode($raw),$k)));t('Legacy readable',bookOpen('diary',$plain,$k)===$plain);t('Unknown format rejected',rejects(fn()=>bookOpen('diary','proani:v9:abc',$k)));t('Invalid base64 rejected',rejects(fn()=>bookOpen('diary',BOOK_CIPHER_PREFIX.'!',$k)));t('Oversize rejected',rejects(fn()=>bookSeal('diary',str_repeat('a',BOOK_PLAIN_LIMIT+1),$k)));
t('Media metadata valid',mediaMetadataValid(['mime'=>'image/png','size'=>100]));t('Unsafe MIME rejected',!mediaMetadataValid(['mime'=>'text/html','size'=>100]));t('Invalid size rejected',!mediaMetadataValid(['mime'=>'image/png','size'=>0]));t('Oversize image rejected',!mediaMetadataValid(['mime'=>'image/png','size'=>52428801]));
$in=fopen('php://memory','w+b');$enc=fopen('php://memory','w+b');fwrite($in,'fixture');rewind($in);mediaEncrypt($in,$enc,$k,7);rewind($enc);mediaDecrypt($enc,null,$k,7,hash('sha256','fixture'));t('Media identity verified',true);rewind($enc);t('Swapped media rejected',rejects(fn()=>mediaDecrypt($enc,null,$k,7,str_repeat('0',64))));fclose($in);fclose($enc);
t('Same origin allowed',apiFetchSiteAllowed('same-origin'));t('CLI compatible',apiFetchSiteAllowed(null));t('Cross site rejected',!apiFetchSiteAllowed('cross-site'));t('Sibling origin rejected',!apiFetchSiteAllowed('same-site'));
foreach($checks as $n=>$ok)echo ($ok?'PASS ':'FAIL ').$n.PHP_EOL;$pass=count(array_filter($checks));echo "Security unit: $pass/".count($checks).PHP_EOL;exit($pass===count($checks)?0:1);
