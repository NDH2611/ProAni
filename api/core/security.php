<?php
declare(strict_types=1);
function apiFetchSiteAllowed(?string $site): bool {
    return $site===null||in_array($site,['same-origin','none'],true);
}
function apiSecurityHeaders(): void {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    header('Referrer-Policy: no-referrer');
    header('Cross-Origin-Resource-Policy: same-origin');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow, noarchive');
    if(!apiFetchSiteAllowed($_SERVER['HTTP_SEC_FETCH_SITE']??null))errorResponse('Cross-origin request rejected',403);
}
