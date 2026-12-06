<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../api/routes/books.php';
$pdo=database();$checks=[];
try{
 $pdo->beginTransaction();
 $row=$pdo->query("SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id='diary' FOR UPDATE")->fetch();
 if(!$row)throw new RuntimeException('Missing diary');
 $initial=bookSnapshot('diary',$row);$checks['Existing book metadata readable']=true;
 $a=str_repeat('a',32);$b=str_repeat('b',32);
 $r=fn($s)=>['left'=>$s,'right'=>''];
 $fixture=['rows'=>[$r('a'),$r('b')],'pages'=>[['id'=>$a,'version'=>1],['id'=>$b,'version'=>1]]];
 $write=$pdo->prepare("UPDATE shared_books SET content=?,page_versions=? WHERE book_id='diary'");
 $write->execute([json_encode($fixture['rows']),json_encode($fixture['pages'])]);
 $get=fn()=>bookSnapshot('diary',$pdo->query("SELECT revision,content,page_versions,updated_at FROM shared_books WHERE book_id='diary' FOR UPDATE")->fetch());
 $save=fn($s)=>$write->execute([json_encode($s['rows']),json_encode($s['pages'])]);
 $op=fn($key,$text)=>['id'=>$key,'version'=>1,'action'=>'put','row'=>$r($text)];
 $s=$get();$x=mergePageOps($s['rows'],$s['pages'],[$op($a,'A')]);$save($x);
 $s=$get();$y=mergePageOps($s['rows'],$s['pages'],[$op($b,'B')]);$save($y);
 $s=$get();$checks['Different-page changes persisted in transaction']=$s['rows']===[$r('A'),$r('B')]&&!$y['conflicts'];
 $z=mergePageOps($s['rows'],$s['pages'],[$op($a,'stale')]);$checks['Stale same-page change rejected']=$z['conflicts']===[$a]&&!$z['changed'];
 $pdo->rollBack();$checks['Test transaction rolled back']=!$pdo->inTransaction();
}catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();$checks['Database test completed']=false;fwrite(STDERR,"Page DB test failed; fixture was not committed.\n");}
foreach($checks as $name=>$ok)echo ($ok?'PASS':'FAIL')." $name\n";
$n=count(array_filter($checks));echo "Page DB tests: $n/4\n";exit($n===4&&count($checks)===4?0:1);
