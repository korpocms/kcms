<?php

declare(strict_types=1);

require dirname(__DIR__, 2).'/backend/bootstrap.php';

$requestUri = $_SERVER['REQUEST_URI'] ?? '/';

if (!is_string($requestUri)) {
    $requestUri = '/';
}

$path = parse_url($requestUri, PHP_URL_PATH);

if ('/api/health' !== $path) {
    http_response_code(404);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Not found'], JSON_THROW_ON_ERROR);

    return;
}

header('Content-Type: application/json; charset=utf-8');

try {
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        getenv('DB_HOST') ?: 'database',
        getenv('DB_PORT') ?: '3306',
        getenv('DB_NAME') ?: 'kcms',
    );

    $connection = new PDO(
        $dsn,
        getenv('DB_USER') ?: 'kcms',
        getenv('DB_PASSWORD') ?: '',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION],
    );
    $connection->query('SELECT 1');

    echo json_encode(['status' => 'ok', 'database' => 'connected'], JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    error_log($error->getMessage());
    http_response_code(503);
    echo json_encode(['status' => 'unavailable', 'database' => 'disconnected'], JSON_THROW_ON_ERROR);
}
