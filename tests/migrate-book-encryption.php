<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require __DIR__.'/../api/core/book-crypto.php';
require __DIR__.'/../api/core/database.php';
$mode=$argv[1]??'check';$pdo=null;
try{
 if(!in_array($mode,['check','apply'],true))throw new RuntimeException('Invalid mode');
 $key=mediaConfig()['key'];$pdo=database();$pdo->beginTransaction();
 $rows=$pdo->query('SELECT book_id,content FROM shared_books ORDER BY book_id FOR UPDATE')->fetchAll();
 if(!supportedBookSet(array_column($rows,'book_id')))throw new RuntimeException('Unexpected book count');
 $legacy=0;$encrypted=0;$empty=0;
 $update=$pdo->prepare('UPDATE shared_books SET content=? WHERE book_id=?');
 foreach($rows as $r){$id=$r['book_id'];$v=$r['content'];if($v===null){++$empty;continue;}
 $plain=bookOpen($id,$v,$key);$decoded=json_decode($plain,true,32,JSON_THROW_ON_ERROR);if(!is_array($decoded)||!array_is_list($decoded))throw new RuntimeException('Invalid book JSON');
 if(str_starts_with($v,BOOK_CIPHER_PREFIX)){++$encrypted;continue;}
 ++$legacy;if($mode==='apply'){$sealed=bookSeal($id,$plain,$key);if(bookOpen($id,$sealed,$key)!==$plain)throw new RuntimeException('Roundtrip mismatch');$update->execute([$sealed,$id]);}}
 if($mode==='apply')$pdo->commit();else $pdo->rollBack();
 echo "PASS $mode: legacy=$legacy encrypted=$encrypted empty=$empty\n";
}catch(Throwable $e){if($pdo&&$pdo->inTransaction())$pdo->rollBack();fwrite(STDERR,"FAIL book migration; transaction rolled back if active.\n");exit(1);}
