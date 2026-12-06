<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
require_once __DIR__.'/../api/core/auth-verifier.php';
function median(array $a):float{sort($a);return (float)$a[intdiv(count($a),2)];}
function measure(callable $verify,string $secret,string $wrong,string $hash):array{
    $times=[];
    foreach([$secret,$wrong,$secret] as $candidate){$start=hrtime(true);$ok=$verify($candidate,$hash);$times[]=(hrtime(true)-$start)/1e6;if($ok!==($candidate===$secret))throw new RuntimeException('Verification compatibility failed');}
    return $times;
}
$configure=in_array('--configure',$argv,true);
$syntheticOnly=in_array('--synthetic-only',$argv,true);
try {
    $hashes=[];
    if($syntheticOnly){
        if(defined('PASSWORD_ARGON2ID'))$hashes[]=password_hash('synthetic-only',PASSWORD_ARGON2ID);
        $hashes[]=password_hash('synthetic-only',PASSWORD_BCRYPT);
    } else {
        require_once __DIR__.'/../api/core/database.php';
        $date=__DIR__.'/../config/auth-date.local.php';if(!is_file($date))throw new RuntimeException('Date config missing');
        $hashes[]=require $date;
        $users=database()->query('SELECT password_hash FROM users')->fetchAll(PDO::FETCH_COLUMN);
        if(count($users)!==2)throw new RuntimeException('Expected two existing accounts');
        array_push($hashes,...$users);
    }
    $profiles=[];$seen=[];$count=0;
    printf("PHP %s | Sodium %s | OPcache loaded: %s\n",PHP_VERSION,function_exists('sodium_crypto_pwhash_str_verify')?SODIUM_LIBRARY_VERSION:'not loaded',extension_loaded('Zend OPcache')?'yes':'no');
    foreach($hashes as $stored){
        if(!is_string($stored))throw new RuntimeException('Unexpected stored hash');
        $info=password_get_info($stored);$algo=$info['algo'];$options=$info['options'];
        if(!in_array($info['algoName'],['argon2id','bcrypt'],true))throw new RuntimeException('Unsupported hash algorithm');
        $key=$info['algoName'].':'.json_encode($options);if(isset($seen[$key]))continue;$seen[$key]=true;
        // Synthetic material only. Never verify, print, or request the users' actual credentials.
        $secret=bin2hex(random_bytes(32));$wrong=bin2hex(random_bytes(32));$sample=password_hash($secret,$algo,$options);
        $profile=authArgonProfile($sample);$oldProfile=authArgonProfile($stored);
        if(password_get_info($sample)['options']!==$options)throw new RuntimeException('Synthetic profile differs from stored profile');
        $native=median(measure('password_verify',$secret,$wrong,$sample));
        printf("PROFILE %s %s | native median %.1f ms\n",$info['algoName'],json_encode($options),$native);
        $count++;
        if($profile!==null && $profile===$oldProfile && function_exists('sodium_crypto_pwhash_str_verify')){
            try{
                $sodium=median(measure(static fn($input,$hash)=>sodium_crypto_pwhash_str_verify($hash,$input),$secret,$wrong,$sample));
                $speed=100*($native-$sodium)/max(0.001,$native);
                $use=$sodium<$native*.90; if($use)$profiles[]=$profile;
                printf("  Sodium median %.1f ms | change %.1f%% faster | selected %s | correct/wrong compatibility PASS\n",$sodium,$speed,$use?'sodium':'native');
            }catch(Throwable $e){echo "  Sodium compatibility not established; native retained.\n";}
        }else echo "  Native retained: Sodium unavailable or profile not compatible.\n";
    }
    if($configure && !$syntheticOnly){
        $cfg=['php'=>PHP_VERSION,'sodium'=>defined('SODIUM_LIBRARY_VERSION')?SODIUM_LIBRARY_VERSION:null,'profiles'=>array_values(array_unique($profiles))];
        $path=__DIR__.'/../config/auth-engine.local.php';$tmp=$path.'.tmp';
        if(file_exists($tmp))throw new RuntimeException('Temporary performance config already exists');
        $content="<?php\ndeclare(strict_types=1);\nreturn ".var_export($cfg,true).";\n";
        try{if(file_put_contents($tmp,$content,LOCK_EX)!==strlen($content)||!rename($tmp,$path))throw new RuntimeException('Unable to save engine preference');}finally{if(is_file($tmp))unlink($tmp);}
        echo "Local engine preference saved. No password hashes, credentials, database rows or rate limits changed.\n";
    }
    echo "Verifier profiles checked: $count | PASS\n";
    exit(0);
}catch(Throwable $e){fwrite(STDERR,"Performance benchmark failed (".get_class($e)."). Native verifier remains available. No credentials printed.\n");exit(1);}
