<?php
declare(strict_types=1);
require_once __DIR__.'/../core/privacy-access.php';
require_once __DIR__.'/../core/privacy.php';
require_once __DIR__.'/books.php';
function privacyNoticeHandler(): never {requireUser();session_write_close();successResponse(privacyNotice());}
function privacyStateHandler(): never {$uid=requireUser();session_write_close();$s=privacyStore(privacyPath(),mediaConfig()['key']);successResponse(($s[(string)$uid]??['consent'=>null,'requests'=>[]])+['sharedAccessAllowed'=>privacySharedStatus($s)]);}
function privacyChangeHandler(): never {$uid=requireUser();requireCsrf();$input=authJson();session_write_close();try{$s=privacyStore(privacyPath(),mediaConfig()['key'],fn($s)=>privacyUpdate($s,$uid,$input));}catch(InvalidArgumentException $e){errorResponse($e->getMessage(),400);}successResponse($s[(string)$uid]+['sharedAccessAllowed'=>privacySharedStatus($s)]);}
function privacyExportHandler(): never {$uid=requireUser();requireCsrf();$input=authJson();if($input!==['scope'=>'shared-books'])errorResponse('Explicit shared export scope required',400);session_write_close();requirePrivacyConsent();$pdo=database();$books=[];foreach($pdo->query('SELECT book_id,revision,content,page_versions,updated_at FROM shared_books ORDER BY book_id') as $row){$books[]=bookSnapshot($row['book_id'],$row);} $s=privacyStore(privacyPath(),mediaConfig()['key']);header('Content-Disposition: attachment; filename="proani-shared-books.json"');successResponse(['exportedAt'=>gmdate('c'),'scope'=>'shared-books','books'=>$books,'privacy'=>$s[(string)$uid]??['consent'=>null,'requests'=>[]],'media'=>'References only; original files via authenticated media API.']);}
