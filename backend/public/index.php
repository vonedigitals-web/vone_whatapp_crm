<?php

use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$vendorAutoload = null;
$autoloadCandidates = [
    __DIR__ . '/../vendor/autoload.php',
    __DIR__ . '/vendor/autoload.php',
    __DIR__ . '/vonecrm/vendor/autoload.php',
    dirname(__DIR__) . '/vendor/autoload.php',
    dirname(__DIR__) . '/vonecrm/vendor/autoload.php',
];

foreach ($autoloadCandidates as $candidate) {
    if (file_exists($candidate)) {
        $vendorAutoload = $candidate;
        break;
    }
}

if (!$vendorAutoload) {
    // If it's an API request, return clean 503 JSON
    $uri = $_SERVER['REQUEST_URI'] ?? '';
    if (str_starts_with($uri, '/api') || str_starts_with($uri, '/webhook')) {
        http_response_code(503);
        header('Content-Type: application/json');
        echo json_encode([
            'status' => 'error',
            'message' => 'Backend vendor dependencies are being initialized. Please extract vendor directory or run deploy_chunk.php.',
            'timestamp' => date('c'),
        ]);
        exit;
    }

    // Route SPA requests to the appropriate frontend interface
    $path = parse_url($uri, PHP_URL_PATH) ?? '/';

    if (str_starts_with($path, '/admin')) {
        $adminFile = file_exists(__DIR__ . '/admin.html') ? __DIR__ . '/admin.html' : __DIR__ . '/public/admin.html';
        if (file_exists($adminFile)) {
            header('Content-Type: text/html; charset=UTF-8');
            include $adminFile;
            exit;
        }
    }

    if ($path === '/' || $path === '/landing') {
        $landingFile = file_exists(__DIR__ . '/landing.html') ? __DIR__ . '/landing.html' : __DIR__ . '/index.html';
        if (file_exists($landingFile)) {
            header('Content-Type: text/html; charset=UTF-8');
            include $landingFile;
            exit;
        }
    }

    // Tenant / User Portal (/login, /templates, /campaigns, /inbox, etc.)
    $tenantFile = file_exists(__DIR__ . '/tenant.html') ? __DIR__ . '/tenant.html' : __DIR__ . '/public/tenant.html';
    if (file_exists($tenantFile)) {
        header('Content-Type: text/html; charset=UTF-8');
        include $tenantFile;
        exit;
    }

    if (file_exists(__DIR__ . '/index.html')) {
        include __DIR__ . '/index.html';
        exit;
    }

    http_response_code(503);
    echo "<h1>VONE DIGITALS CRM</h1><p>Initializing platform dependencies. Please stand by...</p>";
    exit;
}

$baseDir = dirname($vendorAutoload);
$maintenanceCandidates = [
    $baseDir . '/storage/framework/maintenance.php',
    __DIR__ . '/../storage/framework/maintenance.php',
    __DIR__ . '/storage/framework/maintenance.php',
];
foreach ($maintenanceCandidates as $m) {
    if (file_exists($m)) {
        require $m;
        break;
    }
}

require $vendorAutoload;

$bootstrapCandidates = [
    $baseDir . '/bootstrap/app.php',
    __DIR__ . '/../bootstrap/app.php',
    __DIR__ . '/bootstrap/app.php',
];
$bootstrapApp = null;
foreach ($bootstrapCandidates as $b) {
    if (file_exists($b)) {
        $bootstrapApp = $b;
        break;
    }
}

if ($bootstrapApp) {
    (require_once $bootstrapApp)->handleRequest(Request::capture());
} else {
    http_response_code(500);
    echo "bootstrap/app.php not found.";
}