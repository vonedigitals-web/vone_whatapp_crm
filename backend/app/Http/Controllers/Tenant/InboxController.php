<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Services\Inbox\InboxService;
use Illuminate\Http\Request;

class InboxController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $inboxService = new InboxService();

        $filters = $request->only([
            'status',
            'assignee_id',
            'label',
            'search',
            'sort',
            'order',
            'has_unread',
        ]);

        $result = $inboxService->listConversations($tenantId, $filters);

        $isPaginator = $result instanceof \Illuminate\Pagination\AbstractPaginator;
        $items = $isPaginator ? $result->items() : $result;
        $total = $isPaginator ? $result->total() : count($result);

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $isPaginator ? $result->currentPage() : 1,
                'last_page'    => $isPaginator ? $result->lastPage() : 1,
                'per_page'     => $isPaginator ? $result->perPage() : max(25, count($result)),
                'total'        => $total,
            ],
        ]);
    }
}
