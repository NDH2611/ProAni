<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../api/routes/books.php';
$a=str_repeat('a',32);$b=str_repeat('b',32);$c=str_repeat('c',32);$d=str_repeat('d',32);
$r=fn($s)=>['left'=>$s,'right'=>''];
$p=fn($key,$version,$value)=>['id'=>$key,'version'=>$version,'action'=>'put','row'=>$r($value)];
$del=fn($key,$version)=>['id'=>$key,'version'=>$version,'action'=>'delete'];
$rows=[$r('a'),$r('b')];$meta=[['id'=>$a,'version'=>1],['id'=>$b,'version'=>1]];
$apply=fn($snap,$ops)=>mergePageOps($snap['rows'],$snap['pages'],$ops);
$initial=['rows'=>$rows,'pages'=>$meta];$x=$apply($initial,[$p($a,1,'A')]);$y=$apply($x,[$p($b,1,'B')]);
$z=$apply($x,[$p($a,1,'stale'),$p($b,1,'B')]);
$added=$apply($apply($initial,[$p($c,0,'C')]),[$p($d,0,'D')]);
$deleted=$apply($initial,[$del($a,1)]);$afterDelete=$apply($deleted,[$p($a,1,'stale')]);
$last=$apply($deleted,[$del($b,1)]);
$legacy=['revision'=>3,'content'=>json_encode($rows),'page_versions'=>null,'updated_at'=>null];$s=bookSnapshot('diary',$legacy);
$checks=[
 'Different pages merge'=>$y['rows']===[$r('A'),$r('B')]&&!$y['conflicts'],
 'Same page conflict'=>$z['conflicts']===[$a]&&$z['rows']===[$r('A'),$r('B')],
 'Both new pages kept'=>count($added['rows'])===4&&!$added['conflicts'],
 'Deleted page cannot be restored by stale edit'=>$afterDelete['conflicts']===[$a]&&count($afterDelete['rows'])===1,
 'Last page protected'=>$last['conflicts']===[$b]&&count($last['rows'])===1,
 'Stable legacy IDs'=>$s['pages']===bookSnapshot('diary',$legacy)['pages']&&$s['pages'][0]['id']!==$s['pages'][1]['id'],
 'Different occasion IDs'=>$s['pages'][0]['id']!==bookSnapshot('art',$legacy)['pages'][0]['id'],
 'Legacy rows retained'=>$s['rows']===$rows,
 'Version increments'=>$y['pages'][0]['version']===2&&$y['pages'][1]['version']===2,
 'Valid ops'=>pageOpsValid('diary',[$p($a,1,'x'),$del($b,1)]),
 'Duplicate ID rejected'=>!pageOpsValid('diary',[$p($a,1,'x'),$del($a,1)]),
 'Malformed ID rejected'=>!pageOpsValid('diary',[$p('../x',1,'x')]),
 'Invalid page rejected'=>!pageOpsValid('diary',[['id'=>$a,'version'=>1,'action'=>'put','row'=>['left'=>3,'right'=>'']]]),
 'No-op preserves state'=>!$apply($initial,[])['changed'],
 'Stale delete rejected'=>$apply($x,[$del($a,1)])['conflicts']===[$a],
];
foreach($checks as $name=>$ok)echo ($ok?'PASS':'FAIL')." $name\n";
$n=count(array_filter($checks));echo "Page merge tests: $n/".count($checks)."\n";exit($n===count($checks)?0:1);
