<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../api/core/database.php';
try{
 $pdo=database();$pdo->beginTransaction();
 $row=$pdo->query("SELECT revision,content FROM shared_books WHERE book_id='diary' FOR UPDATE")->fetch();
 if(!$row)throw new RuntimeException('Missing diary');
 $stmt=$pdo->prepare('UPDATE shared_books SET content=?,revision=revision+1 WHERE book_id=? AND revision=?');
 $stmt->execute(['[{"left":"test","right":"test"}]','diary',(int)$row['revision']]);if($stmt->rowCount()!==1)throw new RuntimeException('Write test');
 $stmt->execute(['[]','diary',(int)$row['revision']]);if($stmt->rowCount()!==0)throw new RuntimeException('Conflict test');
 $pdo->rollBack();
 $after=$pdo->query("SELECT revision,content FROM shared_books WHERE book_id='diary'")->fetch();
 // Another real user may have saved after rollback; only compare if revision unchanged.
 if(!$after||((int)$after['revision']===(int)$row['revision']&&$after['content']!==$row['content']))throw new RuntimeException('Rollback test');
 echo "PASS transaction write\nPASS stale revision rejected\nPASS test transaction rolled back\nDB passed: 3/3\n";
}catch(Throwable $e){if(isset($pdo)&&$pdo->inTransaction())$pdo->rollBack();fwrite(STDERR,"DB book test failed; no test data committed.\n");exit(1);}
