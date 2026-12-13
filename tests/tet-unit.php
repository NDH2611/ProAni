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
$dates = [
    2025=>'01-29', 2026=>'02-17', 2027=>'02-06', 2028=>'01-26', 2029=>'02-13',
    2030=>'02-02', 2031=>'01-23', 2032=>'02-11', 2033=>'01-31', 2034=>'02-19',
    2035=>'02-08', 2036=>'01-28', 2037=>'02-15', 2038=>'02-04', 2039=>'01-24',
    2040=>'02-12', 2041=>'02-01', 2042=>'01-22', 2043=>'02-10', 2044=>'01-30',
    2045=>'02-17', 2053=>'02-18',
];
foreach ($dates as $year => $date) {
    check(TetCalendar::newYear($year) === strtotime("$year-$date 00:00:00 +0700"), "Vietnamese Tết $year");
}
check(tetSecondsUntilOpen($opens - 1) === 1 && tetSecondsUntilOpen($opens) === 0,'Opening uses midnight in Viet Nam');
$offerEnd = $opens + 72*3600;
check(tetWindow(null,$opens-1)['phase'] === 'waiting', 'Offer stays hidden before midnight');
check(tetWindow(null,$opens) === ['phase'=>'ready','endsAt'=>$offerEnd*1000], 'Offer stays open for the first 72 hours');
$startedAt = $offerEnd - 1;
$selectionEnd = $startedAt + 72*3600;
check(tetWindow(null,$offerEnd)['phase'] === 'expired', 'Unstarted accounts expire at the first deadline');
check(tetWindow($startedAt,$offerEnd) === ['phase'=>'select','endsAt'=>$selectionEnd*1000], 'Starting just before expiry gives a full second window');
check(tetWindow($startedAt,$selectionEnd-1)['phase'] === 'select' && tetWindow($startedAt,$selectionEnd)['phase'] === 'expired', 'Selection expires at its own deadline');
$sharedHistory = tetSharedHistory([
    ['username'=>'hoa','amount'=>'599000'],
    ['username'=>'huong','amount'=>'250000'],
    ['username'=>'other','amount'=>'7000'],
]);
$schedule = tetSchedule(['claim_mode'=>'draw','amount'=>'599000','countdown_only'=>1], ($opens + 1) * 1000, $sharedHistory);
check($schedule['opensAt'] === $opens * 1000 && $schedule['nextOpensAt'] === $nextOpens * 1000,'Both dates are fixed across restarts');
check($schedule['serverNow'] === ($opens + 1) * 1000 && $schedule['claim'] === ['mode'=>'draw','amount'=>599000],'Schedule returns only the saved award');
check($schedule['countdownStartsAt'] === strtotime('2026-12-12 17:00:00 UTC') * 1000,'Sand uses a fixed start across server restarts');
check(tetSchedule(null, $opens * 1000 - 1)['history'] === [], 'Unclaimed countdown starts with empty award history');
check($schedule['countdownOnly'], 'Countdown preference survives loading a saved award');
check(!tetSchedule(['claim_mode'=>'fixed','amount'=>'250000'], $opens * 1000)['countdownOnly'], 'Existing claims keep their result until the user chooses countdown');
check(!$schedule['history'] || !array_key_exists('user_id', $schedule['history'][0]), 'Shared history exposes no account IDs');
check($schedule['history'] === [
    ['year'=>2027,'name'=>'Hòa','amount'=>599000],
    ['year'=>2027,'name'=>'Hương','amount'=>250000],
], 'Both awarded accounts appear under the original event year');
$award = ['claim_mode'=>'draw','amount'=>'599000'];
foreach ([2028, 2029, 2030, 2033, 2034, 2045, 2053] as $year) {
    $change = TetCalendar::newYear($year) * 1000;
    $before = tetSchedule($award, $change - 1, $sharedHistory);
    $after = tetSchedule($award, $change, $sharedHistory);
    check($before['nextYear'] === $year && $before['nextOpensAt'] === $change, "Counts down through the final millisecond of $year");
    check($after['nextYear'] === $year + 1 && $after['nextCountdownStartsAt'] === $change, "Switches at midnight in $year");
    check($after['opensAt'] === $opens * 1000 && $after['claim'] === $before['claim'], "Countdown rollover preserves the award in $year");
    check($after['history'] === $before['history'], "Countdown rollover preserves history in $year");
}
$initial=tetApply($empty,'enter',null,null,fixtureRoll(1));
$selection = tetSchedule(null, $offerEnd*1000, [], $initial + ['startedAt'=>$startedAt]);
check($selection['selection'] === tetPublic($initial), 'Active accounts can resume selection without exposing the deck');
check(tetSchedule(null, $selectionEnd*1000, [], $initial + ['startedAt'=>$startedAt])['selection'] === null, 'Expired accounts cannot resume selection');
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
