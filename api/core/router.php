<?php
declare(strict_types=1);
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/request.php';
final class Router {
    private array $routes = [];
    public function get(string $path, callable $handler): void { $this->add('GET', $path, $handler); }
    public function post(string $path, callable $handler): void { $this->add('POST', $path, $handler); }
    public function add(string $method, string $path, callable $handler): void {
        $this->routes[$this->normalizePath($path)][strtoupper($method)] = $handler;
    }
    public function dispatch(string $method, string $path): never {
        $handlers = $this->routes[$this->normalizePath($path)] ?? null;
        if ($handlers === null) errorResponse('Route not found', 404);
        $method = strtoupper($method);
        if (!isset($handlers[$method])) {
            header('Allow: ' . implode(', ', array_keys($handlers)));
            errorResponse('Method not allowed', 405);
        }
        $handlers[$method]();
        throw new LogicException('Route handler did not terminate the response');
    }
    private function normalizePath(string $path): string { return '/' . trim($path, '/'); }
}
