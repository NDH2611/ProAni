<?php
declare(strict_types=1);
require_once __DIR__.'/privacy.php';
require_once __DIR__.'/database.php';
require_once __DIR__.'/media.php';
function privacySharedIds(): array {
 $rows=database()->query('SELECT id, username FROM users ORDER BY username')->fetchAll();
 if(array_column($rows,'username')!==['hoa','huong'])return [];
 return array_column($rows,'id');
}
function privacySharedStatus(array $state): bool {return privacySharedAllowed($state,privacySharedIds());}
function requirePrivacyConsent(?string $mediaKey=null): void {
 $s=privacyStore(privacyPath(),$mediaKey??mediaConfig()['key']);
 if(!privacySharedStatus($s))errorResponse('Both accounts must accept the current privacy notice before shared access',403);
}
