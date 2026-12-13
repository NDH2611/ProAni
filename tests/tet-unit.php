<?php
declare(strict_types=1);
require __DIR__.'/../api/core/tet.php';

function check(bool $ok, string $message): void {
    if (!$ok) throw new RuntimeException($message);
}
function fixtureRoll(int $secret): Closure {
    return static fn(int $min, int $max): int => $min === 1 && $max === 3 ? $secret : $max;
}
$empty=['revision'=>0,'used'=>0,'deck'=>[],'mode'=>null,'amount'=>null];
$opens = strtotime('2027-02-05 17:00:00 UTC');
$nextOpens = strtotime('2028-01-25 17:00:00 UTC');
check(tetSecondsUntilOpen($opens - 1) === 1 && tetSecondsUntilOpen($opens) === 0,'Opening uses midnight in Viet Nam');
$schedule = tetSchedule(['claim_mode'=>'draw','amount'=>'599000'], ($opens + 1) * 1000);
check($schedule['opensAt'] === $opens * 1000 && $schedule['nextOpensAt'] === $nextOpens * 1000,'Both dates are fixed across restarts');
check($schedule['serverNow'] === ($opens + 1) * 1000 && $schedule['claim'] === ['mode'=>'draw','amount'=>599000],'Schedule returns only the saved award');
check($schedule['countdownStartsAt'] === strtotime('2026-12-12 17:00:00 UTC') * 1000,'Sand uses a fixed start across server restarts');
$initial=tetApply($empty,'enter',null,null,fixtureRoll(1));
check(count($initial['deck'])===9,'Initial deck size');
$unique=array_values(array_unique($initial['deck']));
sort($unique);
check($unique===TET_VALUES,'Initial deck contains only eight ordinary denominations');
check(tetPublic($initial)['remaining']===9,'Automatic shuffle keeps all manual attempts');
check(!array_key_exists('deck',tetPublic($initial)),'Unopened values must stay on the server');
$again=tetApply($initial,'enter',null,null,fixtureRoll(1));
check($again['deck']!==$initial['deck'],'Automatic shuffle changes the slot assignment');
check(tetApply($again,'draw',$initial['revision'],0)===$again,'Stale card selection is rejected');

$secretCount=0;
for($roll=1;$roll<=3;++$roll){
    $result=tetApply($initial,'shuffle',$initial['revision'],null,fixtureRoll($roll));
    check(count($result['deck'])===9 && !array_diff(TET_VALUES,$result['deck']),'All eight values remain in the draw');
    $secretCount+=(int)tetPublic($result)['secret'];
}
check($secretCount===1,'Exactly one of the three manual roll outcomes contains the Secret');
$misses=$initial;
for($roll=0;$roll<3;++$roll){
    $misses=tetApply($misses,'shuffle',$misses['revision'],null,fixtureRoll(2));
    check(!tetPublic($misses)['secret'],'Three consecutive attempts can all miss');
}
check(tetPublic($misses)['remaining']===6,'Each miss consumes one of the nine attempts');
$secret=tetApply($initial,'shuffle',1,null,fixtureRoll(1));
check(tetPublic(tetApply($secret,'enter',null,null,fixtureRoll(3)))['secret'],'Entry only reorders an existing Secret');
check(!tetPublic(tetApply($secret,'shuffle',$secret['revision'],null,fixtureRoll(2)))['secret'],'Manual shuffle can remove the Secret');

$played=$initial;
for($i=0;$i<9;++$i)$played=tetApply($played,'shuffle',$played['revision'],null,fixtureRoll(2));
check(tetPublic($played)['remaining']===0,'Nine manual shuffles');
check(tetApply($played,'shuffle',$played['revision'],null)===$played,'Tenth shuffle is rejected');
$claim=tetApply($played,'draw',$played['revision'],0);
$reveal=tetActionResult($played,$claim,'draw',0);
check($reveal['openedOthers']===[null,...array_slice($played['deck'],1)],'Reveal the eight other slots after claiming');
check(!isset(tetActionResult($claim,$claim,'draw',1)['openedOthers']),'Rejected draws cannot request other values');
check(!isset(tetActionResult($empty,$initial,'enter',null)['openedOthers']),'No values before claiming');
check($claim['amount']===$played['deck'][0],'Selected slot is authoritative');
check(tetApply($claim,'fixed',$claim['revision'],null)===$claim,'A claim blocks any second redemption');
check(tetApply($claim,'draw',$claim['revision'],1)===$claim,'A claim blocks a second envelope');
check(tetApply($claim,'shuffle',$claim['revision'],null)===$claim,'A claim blocks reshuffling');
check(tetApply($claim,'enter',null,null)===$claim,'Reentry returns the same award');
$second=tetApply($initial,'fixed',$initial['revision'],null);
check(tetPublic($second)['claim']===['mode'=>'fixed','amount'=>250000],'Second account and fixed award');
echo "PASS Tet deck, Secret, shuffles, stale requests, fixed and draw claims\n";
