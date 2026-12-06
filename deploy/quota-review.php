<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
require __DIR__.'/../tests/media-lifecycle.php';
require __DIR__.'/capacity.php';
try {
 $root=realpath(dirname(__DIR__,3).'/proani-private/home-runtime/private');
 if(!$root||!is_dir($root.'/media'))throw new RuntimeException('Runtime missing');
 $cfg=json_decode(file_get_contents($root.'/media-config.json'),true,8,JSON_THROW_ON_ERROR);
 $key=base64_decode($cfg['key']??'',true);$quota=$cfg['quota']??null;
 if($key===false||strlen($key)!==32||!is_int($quota)||$quota<1)throw new RuntimeException('Invalid config');
 $inv=lifecycleInventory(['dir'=>$root.'/media','key'=>$key,'quota'=>$quota],[])['summary'];
 $free=disk_free_space($root);if($free===false)throw new RuntimeException('Disk unavailable');
 $used=$inv['pairedBytes'];$planned=plannedMediaBytes(150000000000,(int)$free);
 echo json_encode(['configured_bytes'=>$quota,'used_bytes'=>$used,'free_bytes'=>(int)$free,'conservative_new_data_bytes'=>$planned,'invalid_pairs'=>$inv['invalidPairs'],'unexpected_entries'=>$inv['unexpectedEntries']],JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR),"\n";
 if($inv['invalidPairs']||$inv['unexpectedEntries']||$used>$quota||max(0,$quota-$used)>$planned)throw new RuntimeException('Review capacity or inventory');
 echo "PASS current quota fits conservative local capacity; cloud quota not certified\n";
}catch(Throwable $e){fwrite(STDERR,"REVIEW quota or inventory; no configuration changed\n");exit(1);}
