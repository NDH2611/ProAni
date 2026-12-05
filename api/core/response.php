<?php
declare(strict_types=1);
function jsonResponse(array $payload, int $status = 200): never {
    $body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo $body;
    exit;
}
function successResponse(array $data = [], int $status = 200): never {
    jsonResponse(['success'=>true,'data'=>$data], $status);
}
function errorResponse(string $message, int $status = 400): never {
    jsonResponse(['success'=>false,'message'=>$message], $status);
}
