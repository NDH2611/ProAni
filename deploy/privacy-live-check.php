<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
try{
 require '/srv/xampp/htdocs/ProAni/api/core/privacy-access.php';
 $s=privacyStore(privacyPath(),mediaConfig()['key']);
 foreach(database()->query('SELECT id,username FROM users ORDER BY username') as $row){if(!in_array($row['username'],['hoa','huong'],true))continue;$c=$s[(string)$row['id']]['consent']??null;$ok=is_array($c)&&($c['version']??null)===PRIVACY_VERSION&&($c['accepted']??null)===true;echo $row['username'].': '.($ok?'ACCEPTED':'PENDING').PHP_EOL;}
 if(!privacySharedStatus($s)){fwrite(STDERR,"PENDING: both users must independently accept current notice. No consent details printed.\n");exit(2);}
 echo "PASS both current consents recorded in real runtime; not legal certification\n";
}catch(Throwable $e){fwrite(STDERR,"FAIL real consent check; no personal data printed\n");exit(1);}
