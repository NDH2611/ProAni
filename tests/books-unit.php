<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../api/routes/books.php';
$results=[];
function check(string $n,bool $ok):void{global $results;$results[$n]=$ok;}
$diary=[['left'=>'Tiếng Việt ♥','right'=>'']];
$art=[['date'=>'','title'=>'','message'=>'','original'=>'data:image/png;base64,AA==']];
$album=[['left'=>['date'=>'','title'=>'','description'=>''],'right'=>['date'=>'','title'=>'','description'=>'']]];
$voice=[['title'=>'','author'=>'','date'=>'','note'=>'','audio'=>'data:audio/webm;codecs=opus;base64,AA==']];
check('Diary accepted',bookRowsValid('diary',$diary));check('Art accepted',bookRowsValid('art',$art));check('Album accepted',bookRowsValid('album',$album));check('Voice accepted',bookRowsValid('voice',$voice));
$bad=$art;$bad[0]['original']='data:image/svg+xml;base64,AA==';check('SVG rejected',!bookRowsValid('art',$bad));
$bad=$art;$bad[0]['original']='https://example.test/track';check('Remote image rejected',!bookRowsValid('art',$bad));
$bad=$voice;$bad[0]['audio']='data:audio/webm;base64,%%%';check('Invalid base64 rejected',!bookRowsValid('voice',$bad));
check('Empty book rejected',!bookRowsValid('diary',[]));check('Too many pages rejected',!bookRowsValid('diary',array_fill(0,201,$diary[0])));check('Wrong types rejected',!bookRowsValid('diary',[['left'=>1,'right'=>'']]));check('Unexpected field rejected',!bookRowsValid('diary',[['left'=>'','right'=>'','admin'=>true]]));
$bad=$diary;$bad[0]['left']=str_repeat('a',100001);check('Overlong field rejected',!bookRowsValid('diary',$bad));
$blankWish=['left'=>'','right'=>'','color'=>''];
$writtenWish=['left'=>'Một điều ước','right'=>'♥','color'=>'mint'];
check('Blank and written wish slots accepted',bookRowsValid('wishes',[$blankWish,$writtenWish]));
check('Colored empty hearts can be stored',bookRowsValid('wishes',[
    array_replace($blankWish,['color'=>'rose']),
    array_replace($blankWish,['color'=>'#126Abc']),
]));
check('Custom RGB colors are accepted for written wishes',bookRowsValid('wishes',[array_replace($writtenWish,['color'=>'#23af90'])]));
check('Only complete six-digit RGB values are accepted',!bookRowsValid('wishes',[array_replace($blankWish,['color'=>'#1234g6'])]));
check('An unoccupied slot cannot contain wish text',!bookRowsValid('wishes',[array_replace($writtenWish,['color'=>''])]));
check('Unknown wish color rejected',!bookRowsValid('wishes',[array_replace($writtenWish,['color'=>'violet'])]));
check('Old and new backup book sets accepted',supportedBookSet(PROANI_LEGACY_BOOK_IDS)&&supportedBookSet(PROANI_BOOK_IDS));
check('Unknown backup book rejected',!supportedBookSet([...PROANI_BOOK_IDS,'unknown']));
check('Wish book has an independent encryption context',bookCryptoAAD('wishes')==='ProAni book v1:wishes');
foreach($results as $name=>$ok)echo ($ok?'PASS':'FAIL')." $name\n";
$n=count(array_filter($results));echo "Validation passed: $n/".count($results)."\n";exit($n===count($results)?0:1);
