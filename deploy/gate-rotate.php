<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit(1);}
function rotateGate(string $file,string $user): string {
    if(!in_array($user,['hoa','huong'],true)||!is_file($file)||is_link($file))throw new RuntimeException('Invalid input');
    $hashes=json_decode(file_get_contents($file),true,8,JSON_THROW_ON_ERROR);
    if(!is_array($hashes)||count($hashes)!==2||!isset($hashes['hoa'],$hashes['huong']))throw new RuntimeException('Invalid credential file');
    foreach($hashes as $hash)if(!is_string($hash)||!preg_match('/^[a-f0-9]{64}$/D',$hash))throw new RuntimeException('Invalid hash');
    if($hashes['hoa']===$hashes['huong'])throw new RuntimeException('Duplicate hash');
    $token=bin2hex(random_bytes(32));$hashes[$user]=hash('sha256',$token);
    $temp=$file.'.'.bin2hex(random_bytes(8)).'.tmp';$raw=json_encode($hashes,JSON_THROW_ON_ERROR);
    $fp=fopen($temp,'xb');if(!$fp)throw new RuntimeException('Cannot create replacement');
    try{try{if(fwrite($fp,$raw)!==strlen($raw)||!fflush($fp))throw new RuntimeException('Write failed');}finally{fclose($fp);}if(!chmod($temp,0600)||!rename($temp,$file))throw new RuntimeException('Replacement failed');}finally{if(is_file($temp))unlink($temp);}
    return $token;
}
if(realpath($_SERVER['SCRIPT_FILENAME']??'')!==__FILE__)return;
try{if($argc!==2)throw new RuntimeException('Specify account');$file=dirname(__DIR__,3).'/proani-private/home-runtime/config/gate-hashes.json';$token=rotateGate($file,$argv[1]);echo "New token for {$argv[1]} (save privately; do not paste in chat):\n$token\n";}catch(Throwable $e){fwrite(STDERR,"FAIL rotation; inspect locally before starting gate.\n");exit(1);}
