<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'||$argc!==2)exit(1);
$d=$argv[1];if(!is_file($d.'/config/database.local.php')||file_exists($d.'/seed.json'))exit(1);
$users=[];$tokens=[];$hashes=[];foreach(['hoa'=>'123456','huong'=>'654321'] as $u=>$pin){$users[]=['id'=>count($users)+1,'username'=>$u,'password_hash'=>password_hash(hash('sha256',"01012000\0".$pin),PASSWORD_ARGON2ID),'created_at'=>'2026-01-01 00:00:00'];$tokens[$u]=bin2hex(random_bytes(32));$hashes[$u]=hash('sha256',$tokens[$u]);}
$books=[];foreach(['art','diary','album','voice'] as $id)$books[]=['book_id'=>$id,'revision'=>0,'content'=>null,'updated_by'=>null,'updated_at'=>null,'page_versions'=>null];
foreach(['seed.json'=>['users'=>$users,'shared_books'=>$books],'config/gate-hashes.json'=>$hashes,'fixture-tokens.json'=>$tokens] as $file=>$v){if(file_put_contents($d.'/'.$file,json_encode($v,JSON_THROW_ON_ERROR))===false)exit(1);}
echo "PASS temporary accounts and edge credentials generated\n";
