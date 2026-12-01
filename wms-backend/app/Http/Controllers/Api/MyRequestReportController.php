<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StockRequest;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class MyRequestReportController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $this->validatedFilters($request);

        return response()->json(['data' => $this->rows($request, $filters)]);
    }

    public function pdf(Request $request): Response
    {
        $filters = $this->validatedFilters($request);
        $rows = $this->rows($request, $filters);
        $pdf = Pdf::loadView('reports.my-requests', [
            'rows' => $rows,
            'requesterName' => $request->user()->name,
            'filters' => $filters,
            'generatedAt' => now(),
        ])->setPaper('a4', 'portrait');

        return $pdf->download('my-request-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function validatedFilters(Request $request): array
    {
        return $request->validate([
            'date_from' => ['sometimes', 'nullable', 'date'],
            'date_to' => ['sometimes', 'nullable', 'date', 'after_or_equal:date_from'],
            'status' => [
                'sometimes', 'nullable',
                Rule::in([
                    'PENDING_RECOMMENDATION', 'PENDING_APPROVAL', 'PARTIALLY_PROCESSED',
                    'PARTIALLY_ISSUED', 'APPROVED', 'REJECTED', 'RETURNED', 'ISSUED', 'CANCELLED',
                ]),
            ],
        ]);
    }

    private function rows(Request $request, array $filters): array
    {
        $query = StockRequest::query()
            ->with([
                'items.item',
                'approver.staffProfile.role',
                'actions' => fn ($actions) => $actions->where('stage', 'APPROVAL')->where('action', 'APPROVED')->orderBy('acted_at'),
                'actions.actor.staffProfile.role',
            ])
            ->where('requester_id', $request->user()->id)
            ->latest();

        if (! empty($filters['date_from'])) {
            $query->whereDate('created_at', '>=', $filters['date_from']);
        }
        if (! empty($filters['date_to'])) {
            $query->whereDate('created_at', '<=', $filters['date_to']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query->get()->map(function (StockRequest $stockRequest) {
            $approvers = $stockRequest->actions
                ->pluck('actor')
                ->filter()
                ->unique('id')
                ->map(fn ($user) => [
                    'name' => $user->name,
                    'position' => $user->role_label ?? 'Approver',
                ])->values();

            if ($approvers->isEmpty() && $stockRequest->approver) {
                $approvers->push([
                    'name' => $stockRequest->approver->name,
                    'position' => $stockRequest->approver->role_label ?? 'Approver',
                ]);
            }

            return [
                'id' => $stockRequest->id,
                'reference_number' => $stockRequest->request_number,
                'date' => ($stockRequest->submitted_at ?? $stockRequest->created_at)?->toDateString(),
                'status' => $stockRequest->status,
                'items' => $stockRequest->items->map(fn ($item) => [
                    'item_code' => $item->item?->item_code ?? '',
                    'name' => $item->item?->name_en ?? 'Item',
                    'quantity' => $item->quantity_requested,
                ])->values(),
                'approved_by' => $approvers,
            ];
        })->all();
    }
}
