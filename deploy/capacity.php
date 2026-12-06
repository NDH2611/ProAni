<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
// Conservative planning only. Reserve local recovery and system headroom; never increase live quota.
function plannedMediaBytes(int $cloudBytes,int $homeBytes,int $reserveBytes=21474836480):int {
    if(min($cloudBytes,$homeBytes,$reserveBytes)<0)throw new InvalidArgumentException('Invalid capacity');
    return max(0,min(130000000000,(int)floor(max(0,$cloudBytes-$reserveBytes)*0.9),(int)floor(max(0,$homeBytes-$reserveBytes)/2)));
}
if(realpath($_SERVER['SCRIPT_FILENAME']??'')!==__FILE__)return;
if(($argv[1]??'')==='test'){
    $g=1000000000; $cases=[[150*$g,200*$g,20*$g,90*$g],[150*$g,100*$g,20*$g,40*$g],[150*$g,10*$g,20*$g,0],[50*$g,500*$g,20*$g,27*$g]];
    foreach($cases as [$a,$b,$c,$want])if(plannedMediaBytes($a,$b,$c)!==$want)throw new RuntimeException('Capacity test failed');
    echo "Capacity planning: 4/4 PASS\n";exit;
}
$free=disk_free_space($argv[1]??dirname(__DIR__,3));if($free===false)exit(1);
echo json_encode(['home_free_bytes'=>(int)$free,'provisional_quota_bytes'=>plannedMediaBytes(150000000000,(int)$free),'note'=>'Planning only; assumes two local copies plus reserve; measure actual cloud filesystem before enforcing'],JSON_PRETTY_PRINT),"\n";
