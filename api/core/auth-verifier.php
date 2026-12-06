<?php
declare(strict_types=1);
/** Only use Sodium for canonical Argon2id v19 hashes with one lane, after a local compatibility/speed check. */
function authArgonProfile(string $hash): ?string
{
    return preg_match('~^\$argon2id\$v=19\$(m=[1-9][0-9]*,t=[1-9][0-9]*,p=1)\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$~D', $hash, $m) === 1 ? $m[1] : null;
}
function authVerifierEngine(string $hash): string
{
    $profile=authArgonProfile($hash);
    if ($profile===null || !function_exists('sodium_crypto_pwhash_str_verify')) return 'native';
    static $config=null;
    if ($config===null) {
        $path=__DIR__.'/../config/auth-engine.local.php';
        $value=is_file($path) ? require $path : [];
        $config=is_array($value)?$value:[];
    }
    if (($config['php']??null)!==PHP_VERSION || ($config['sodium']??null)!==SODIUM_LIBRARY_VERSION || !is_array($config['profiles']??null)) return 'native';
    return in_array($profile,$config['profiles'],true)?'sodium':'native';
}
function authVerifySecret(string $material,string $hash): bool
{
    $started=hrtime(true);
    $engine=authVerifierEngine($hash);
    if ($engine==='sodium') {
        // Do not try a second verifier on a normal wrong password.
        try {$ok=sodium_crypto_pwhash_str_verify($hash,$material);}
        catch (SodiumException|ValueError $exception) {$engine='native';$ok=password_verify($material,$hash);}
    } else $ok=password_verify($material,$hash);
    // Local diagnostics only. Never send the hash, secret, or other account details.
    if (PHP_SAPI!=='cli' && !headers_sent() && in_array($_SERVER['REMOTE_ADDR']??'', ['127.0.0.1','::1'],true) && in_array(strtolower($_SERVER['HTTP_HOST']??''), ['localhost','localhost:80','127.0.0.1','127.0.0.1:80'],true)) {
        header('Server-Timing: auth_verify;dur='.number_format((hrtime(true)-$started)/1e6,1,'.','').';desc="'.$engine.'"');
    }
    return $ok;
}
