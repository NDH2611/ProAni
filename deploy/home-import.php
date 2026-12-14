<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
require '/srv/xampp/htdocs/ProAni/api/core/database.php';
require '/srv/xampp/htdocs/ProAni/api/core/book-ids.php';
try{
 $raw=file_get_contents('/tmp/proani-home-seed.json');if($raw===false||strlen($raw)>64*1024*1024)throw new RuntimeException('Seed unavailable');
 $data=json_decode($raw,true,64,JSON_THROW_ON_ERROR);unset($raw);
 $columns=['users'=>['id','username','password_hash','created_at'],'shared_books'=>['book_id','revision','content','updated_by','updated_at','page_versions']];
 if(!is_array($data)||count($data['users']??[])!==2||!is_array($data['shared_books']??null))throw new RuntimeException('Invalid seed');
 $normalize=static function(array $rows,array $cols):array{$result=[];foreach($rows as $r){if(!is_array($r)||array_diff($cols,array_keys($r))||array_diff(array_keys($r),$cols))throw new RuntimeException('Schema mismatch');$v=[];foreach($cols as $c)$v[$c]=$r[$c]===null?null:(string)$r[$c];$id=(string)$v[$cols[0]];if(isset($result[$id]))throw new RuntimeException('Duplicate ID');$result[$id]=$v;}ksort($result);return $result;};
 $names=array_column($data['users'],'username');sort($names);$books=array_column($data['shared_books'],'book_id');sort($books);
 if($names!==['hoa','huong']||!supportedBookSet($books))throw new RuntimeException('Unexpected identities');
 $db=database();$db->exec("SET time_zone = '+00:00'");if($db->query('SELECT DATABASE()')->fetchColumn()!=='proani')throw new RuntimeException('Unexpected target');
 $db->beginTransaction();
 if((int)$db->query('SELECT COUNT(*) FROM users')->fetchColumn()!==0||(int)$db->query('SELECT COUNT(*) FROM shared_books WHERE revision<>0 OR content IS NOT NULL OR updated_by IS NOT NULL OR page_versions IS NOT NULL')->fetchColumn()!==0||(int)$db->query('SELECT COUNT(*) FROM shared_books')->fetchColumn()!==4)throw new RuntimeException('Target not empty; never overwrite');
 $addBook=$db->prepare('INSERT INTO shared_books (book_id) VALUES (?)');
 foreach(array_diff($books,PROANI_LEGACY_BOOK_IDS) as $book)$addBook->execute([$book]);
 foreach($columns as $table=>$cols){$normalize($data[$table],$cols);if($table==='users'){$sql='INSERT INTO users ('.implode(',',$cols).') VALUES (?,?,?,?)';$s=$db->prepare($sql);foreach($data[$table] as $r)$s->execute(array_map(fn($c)=>$r[$c],$cols));}else{$rest=array_slice($cols,1);$s=$db->prepare('UPDATE shared_books SET '.implode(',',array_map(fn($c)=>$c.'=?',$rest)).' WHERE book_id=?');foreach($data[$table] as $r)$s->execute([...array_map(fn($c)=>$r[$c],$rest),$r['book_id']]);}
 if($normalize($db->query('SELECT '.implode(',',$cols).' FROM '.$table)->fetchAll(),$cols)!==$normalize($data[$table],$cols))throw new RuntimeException('Row mismatch');}
 if(array_key_exists('tet_draws',$data)){
  $fields=['user_id','shuffle_count','revision','envelopes','claim_mode','amount','countdown_only','selection_started_at'];
  $rows=$data['tet_draws'];
  if(!is_array($rows)||!array_is_list($rows)||count($rows)>2)throw new RuntimeException('Invalid Tet seed');
  $rows=array_map(static fn(array $row):array=>$row+['countdown_only'=>0,'selection_started_at'=>null],$rows);
  $expected=$normalize($rows,$fields);
  $insert=$db->prepare('INSERT INTO tet_draws ('.implode(',',$fields).') VALUES (?,?,?,?,?,?)');
  foreach($rows as $row)$insert->execute(array_map(fn($field)=>$row[$field],$fields));
  $actual=$db->query('SELECT '.implode(',',$fields).' FROM tet_draws')->fetchAll();
  if($normalize($actual,$fields)!==$expected)throw new RuntimeException('Tet row mismatch');
 }
 $db->commit();echo "PASS exact restored rows (2 accounts, all book rows)\n";
}catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();fwrite(STDERR,"FAIL isolated import; target unchanged if transaction rolled back. No secrets printed.\n");exit(1);}
