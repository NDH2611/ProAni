<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require __DIR__.'/backup-tool.php';
require_once __DIR__.'/../api/core/book-crypto.php';
// Restore into a fresh, randomly named disposable schema. Never select or write live proani.
$admin=null;$scratch=null;$created=false;$ok=false;
try {
 $source=$argv[1]??'';$pass=rtrim((string)fgets(STDIN),"\r\n");$rootPass=rtrim((string)fgets(STDIN),"\r\n");
 if(strlen($pass)<16)throw new RuntimeException('Invalid backup passphrase length');
 $n=backupVerify($source,$pass);echo "PASS authenticated backup ($n entries)\n";
 [$key,$manifest]=backupManifest($source,$pass);$entry=$manifest['database.json'];
 if($entry['size']>64*1024*1024)throw new RuntimeException('Database entry exceeds drill memory bound');
 $in=fopen($source.'/'.$entry['id'].'.enc','rb');$out=fopen('php://memory','w+b');
 try{mediaDecrypt($in,$out,$key,$entry['size']);rewind($out);$data=json_decode(stream_get_contents($out),true,64,JSON_THROW_ON_ERROR);}finally{fclose($in);fclose($out);sodium_memzero($key);}
 $columns=['users'=>['id','username','password_hash','created_at'],'shared_books'=>['book_id','revision','content','updated_by','updated_at','page_versions']];
 if(!is_array($data)||count($data['users']??[])!==2||!is_array($data['shared_books']??null)||!supportedBookSet(array_column($data['shared_books'],'book_id')))throw new RuntimeException('Unexpected backup rows');
 foreach($columns as $table=>$cols){foreach($data[$table] as $row){if(!is_array($row)||array_diff($cols,array_keys($row))||array_diff(array_keys($row),$cols))throw new RuntimeException('Backup schema differs from Stage 4.1');}}
 echo "PASS backup schema\n";
 $opts=[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC];
 $admin=new PDO('mysql:host=127.0.0.1;port=3306;charset=utf8mb4','root',$rootPass,$opts);
 $scratch='proani_restore_'.bin2hex(random_bytes(12));
 $admin->exec("CREATE DATABASE `$scratch` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");$created=true;
 $db=new PDO("mysql:host=127.0.0.1;port=3306;dbname=$scratch;charset=utf8mb4",'root',$rootPass,$opts);unset($rootPass,$pass);
 if($db->query('SELECT DATABASE()')->fetchColumn()!==$scratch)throw new RuntimeException('Scratch schema check failed');
 // Match the Stage 4.1 tables explicitly; never execute SQL extracted from a backup.
 $db->exec('CREATE TABLE users (id TINYINT UNSIGNED PRIMARY KEY, username VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE, password_hash VARCHAR(255) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB');
 $db->exec('CREATE TABLE shared_books (book_id VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, revision INT UNSIGNED NOT NULL DEFAULT 0, content MEDIUMTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL, updated_by TINYINT UNSIGNED NULL, updated_at TIMESTAMP NULL DEFAULT NULL, page_versions MEDIUMTEXT NULL, FOREIGN KEY(updated_by) REFERENCES users(id)) ENGINE=InnoDB');
 echo "PASS separate scratch database\n";
 $db->beginTransaction();
 foreach($columns as $table=>$cols){$stmt=$db->prepare('INSERT INTO '.$table.' ('.implode(',',$cols).') VALUES ('.implode(',',array_fill(0,count($cols),'?')).')');foreach($data[$table] as $row){$stmt->execute(array_map(fn($c)=>$row[$c],$cols));}}
 $db->commit();echo "PASS restored two users and all book rows\n";
 $normalize=static function(array $rows,array $cols):array{$result=[];foreach($rows as $row){$r=[];foreach($cols as $c)$r[$c]=$row[$c]===null?null:(string)$row[$c];$result[(string)$r[$cols[0]]]=$r;}ksort($result);return $result;};
 foreach($columns as $table=>$cols){$actual=$db->query('SELECT '.implode(',',$cols).' FROM '.$table)->fetchAll();if($normalize($actual,$cols)!==$normalize($data[$table],$cols))throw new RuntimeException('Restored data differs');}
 echo "PASS exact restored row comparison\n";
 $fixtureKey=random_bytes(32);$sample=json_encode([['left'=>'Tiếng Việt ♥','right'=>'Recovery fixture']],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);$versions=json_encode([['id'=>bin2hex(random_bytes(16)),'version'=>1]],JSON_THROW_ON_ERROR);
 $stmt=$db->prepare("UPDATE shared_books SET content=?,page_versions=?,revision=1 WHERE book_id='diary'");$sealed=bookSeal('diary',$sample,$fixtureKey);$stmt->execute([$sealed,$versions]);$row=$db->query("SELECT content,page_versions FROM shared_books WHERE book_id='diary'")->fetch();if(($row['content']!==$sealed||bookOpen('diary',$row['content'],$fixtureKey)!==$sample)||$row['page_versions']!==$versions)throw new RuntimeException('Fixture mismatch');echo "PASS synthetic nonempty page roundtrip in scratch\n";$ok=true;
}catch(Throwable $e){fwrite(STDERR,"FAIL restore drill (".get_class($e)."). Check credentials, backup, schema and disk space. No secrets printed.\n");}
finally{if(isset($db)){if($db->inTransaction())$db->rollBack();$db=null;}if($created){try{$admin->exec("DROP DATABASE `$scratch`");echo "PASS scratch database removed\n";}catch(Throwable){$ok=false;fwrite(STDERR,"FAIL cleanup; remove only scratch database $scratch manually.\n");}}}
if($ok)echo "Restore DB drill: 7/7 PASS. Active database unchanged. Not a full media restore.\n";exit($ok?0:1);
