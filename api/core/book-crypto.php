<?php
declare(strict_types=1);
require_once __DIR__.'/media.php';
require_once __DIR__.'/book-ids.php';
const BOOK_CIPHER_PREFIX='proani:v1:';
const BOOK_PLAIN_LIMIT=6291456;
function bookCryptoKey(string $master): string {
    if(strlen($master)!==32)throw new RuntimeException('Invalid master key');
    return hash_hkdf('sha256',$master,32,'ProAni book encryption v1','ProAni key separation v1');
}
function bookCryptoAAD(string $id): string {
    if(!in_array($id,PROANI_BOOK_IDS,true))throw new RuntimeException('Invalid book ID');
    return 'ProAni book v1:'.$id;
}
function bookSeal(string $id,string $plain,?string $master=null): string {
    if(strlen($plain)>BOOK_PLAIN_LIMIT)throw new RuntimeException('Book exceeds encryption limit');
    $key=bookCryptoKey($master??mediaConfig()['key']);$nonce=random_bytes(24);
    try{return BOOK_CIPHER_PREFIX.base64_encode($nonce.sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($plain,bookCryptoAAD($id),$nonce,$key));}
    finally{sodium_memzero($key);}
}
function bookOpen(string $id,string $stored,?string $master=null): string {
    // Legacy plaintext is accepted only as an actual JSON array, for migration and old backups.
    if(!str_starts_with($stored,BOOK_CIPHER_PREFIX)){
        if(!str_starts_with(ltrim($stored),'[')||strlen($stored)>BOOK_PLAIN_LIMIT)throw new RuntimeException('Unsupported book format');
        return $stored;
    }
    if(strlen($stored)>strlen(BOOK_CIPHER_PREFIX)+4*(int)ceil((BOOK_PLAIN_LIMIT+40)/3))throw new RuntimeException('Ciphertext too large');
    $raw=base64_decode(substr($stored,strlen(BOOK_CIPHER_PREFIX)),true);
    if($raw===false||strlen($raw)<40)throw new RuntimeException('Invalid book ciphertext');
    $key=bookCryptoKey($master??mediaConfig()['key']);
    try{$plain=sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(substr($raw,24),bookCryptoAAD($id),substr($raw,0,24),$key);
        if($plain===false||strlen($plain)>BOOK_PLAIN_LIMIT)throw new RuntimeException('Book authentication failed');return $plain;}
    finally{sodium_memzero($key);}
}
