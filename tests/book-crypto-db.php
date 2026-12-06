<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require __DIR__.'/../api/routes/books.php';
$pdo=null;
try{
 $pdo=database();$pdo->beginTransaction();
 $before=$pdo->query("SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id='diary' FOR UPDATE")->fetch();
 if(!$before)throw new RuntimeException('Missing diary');
 bookSnapshot('diary',$before);
 $sample=[['left'=>'Stage 6.4 synthetic fixture '.bin2hex(random_bytes(8)),'right'=>'Tiếng Việt']];
 $plain=json_encode($sample,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);$cipher=bookSeal('diary',$plain);
 $meta=json_encode([['id'=>bin2hex(random_bytes(16)),'version'=>1]],JSON_THROW_ON_ERROR);
 $stmt=$pdo->prepare("UPDATE shared_books SET content=?,page_versions=? WHERE book_id='diary'");$stmt->execute([$cipher,$meta]);
 $row=$pdo->query("SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id='diary'")->fetch();
 if($row['content']!==$cipher||str_contains($row['content'],$sample[0]['left'])||bookSnapshot('diary',$row)['rows']!==$sample)throw new RuntimeException('Ciphertext DB roundtrip failed');
 echo "PASS ciphertext persisted and decrypted through bookSnapshot\n";
 $pdo->rollBack();$after=$pdo->query("SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id='diary'")->fetch();
 if($before!==$after)throw new RuntimeException('Database changed during drill; inspect');
 echo "PASS fixture rolled back; active row unchanged\nBook crypto DB: 2/2 PASS\n";
}catch(Throwable $e){if($pdo&&$pdo->inTransaction())$pdo->rollBack();fwrite(STDERR,"FAIL book crypto DB test\n");exit(1);}
