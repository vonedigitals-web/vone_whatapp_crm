<?php

namespace App\Http\Middleware\Admin;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class AuditAdminAction
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $this->log(
            $request,
            $this->buildAction($request),
            $request->route()?->getName() ?? $request->path()
        );

        return $response;
    }

    private function buildAction(Request $request): string
    {
        return strtoupper($request->method()) . ' ' . $request->path();
    }

    private function log(Request $request, string $action, string $routeName): void
    {
        if (! Auth::guard('admin')->check()) {
            return;
        }

        $admin = Auth::guard('admin')->user();

        $payload = [
            'route' => $routeName,
            'method' => strtoupper($request->method()),
            'path' => $request->path(),
            'input' => $this->sanitize($request->except(['password', 'password_confirmation', '_token'])),
            'query' => $request->query(),
        ];

        \App\Models\AdminActivityLog::create([
            'admin_id' => $admin->id,
            'action' => $action,
            'entity_type' => $this->extractEntityType($routeName),
            'entity_id' => $this->extractEntityId($request),
            'details' => $payload,
            'ip_address' => $request->ip(),
        ]);
    }

    private function extractEntityType(string $routeName): ?string
    {
        $segments = explode('.', $routeName);

        return count($segments) >= 2 ? $segments[0] : null;
    }

    private function extractEntityId(Request $request): ?int
    {
        $id = $request->route('id');

        return $id !== null ? (int) $id : null;
    }

    private function sanitize(array $input): array
    {
        return array_map(function ($value) {
            if (is_string($value) && strlen($value) > 500) {
                return substr($value, 0, 500) . '...[truncated]';
            }

            return $value;
        }, $input);
    }
}
