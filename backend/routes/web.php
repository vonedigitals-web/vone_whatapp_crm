<?php

use Illuminate\Support\Facades\Route;

// Super Admin SPA — serves admin.html for all /admin/* routes
Route::get('/admin/{path?}', function () {
    foreach ([
        public_path('admin.html'),
        base_path('admin.html'),
        base_path('public/admin.html'),
    ] as $candidate) {
        if (file_exists($candidate)) {
            return response()->file($candidate);
        }
    }
    return response('Admin build not found. Run: cd frontend && npm run build', 404);
})->where('path', '.*');

// Public Landing Page — serves landing.html at /
Route::get('/', function () {
    foreach ([
        public_path('landing.html'),
        base_path('landing.html'),
        public_path('index.html'),
        base_path('index.html'),
        public_path('tenant.html'),
        base_path('tenant.html'),
    ] as $candidate) {
        if (file_exists($candidate)) {
            return response()->file($candidate, ['Content-Type' => 'text/html']);
        }
    }
    return response('Landing page not found.', 404);
})->name('home');

Route::get('/landing', function () {
    return redirect('/');
});

// Smart Link Redirection (for WhatsApp Channel / Group / wa.me links to comply with Meta button rules)
Route::get('/l/{code}', function (string $code) {
    $decoded = base64_decode(strtr($code, '-_', '+/'));
    if (!empty($decoded) && filter_var($decoded, FILTER_VALIDATE_URL)) {
        return redirect()->away($decoded);
    }
    return redirect('/');
});

Route::get('/redirect', function (\Illuminate\Http\Request $request) {
    $target = $request->query('url') ?: $request->query('to');
    if (!empty($target) && filter_var($target, FILTER_VALIDATE_URL)) {
        return redirect()->away($target);
    }
    return redirect('/');
});

// Public Storage Media Serving Route (ensures 100% reliable image/media delivery)
Route::get('/storage/{path}', function (string $path) {
    if (str_contains($path, '..') || preg_match('/^(app|framework|logs)(\/|$)/i', $path)) {
        abort(403);
    }
    foreach ([
        public_path('storage/' . $path),
        storage_path('app/public/' . $path),
        base_path('public/storage/' . $path),
        base_path('storage/app/public/' . $path),
    ] as $candidate) {
        if (file_exists($candidate) && !is_dir($candidate)) {
            $mime = mime_content_type($candidate) ?: 'application/octet-stream';
            return response()->file($candidate, [
                'Content-Type'                => $mime,
                'Access-Control-Allow-Origin' => '*',
                'Cache-Control'               => 'public, max-age=604800',
            ]);
        }
    }
    abort(404);
})->where('path', '.*');

// Tenant SPA — serves tenant.html for all other routes (excluding api, webhook, up, health, l, redirect, storage)
Route::get('/{path?}', function () {
    foreach ([
        public_path('tenant.html'),
        base_path('tenant.html'),
        base_path('public/tenant.html'),
    ] as $candidate) {
        if (file_exists($candidate)) {
            return response()->file($candidate);
        }
    }
    return response('Tenant build not found. Run: cd frontend && npm run build', 404);
})->where('path', '^(?!api|webhook|up|health|l|redirect|storage).*');

