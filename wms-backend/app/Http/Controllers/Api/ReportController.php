<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Division;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockReceipt;
use App\Models\StockRequest;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class ReportController extends Controller
{
    private function selectedDivisionName(Request $request): ?string
    {
        if (! $request->filled('division_id')) {
            return null;
        }

        $divisionId = $request->integer('division_id');
        if (! $this->resolveDivisionIds($request)->contains($divisionId)) {
            return null;
        }

        return Division::find($divisionId)?->name_en;
    }

    // ------------------------------------------------------------------
    // Shared scoping helper — same Commissioner-vs-everyone-else pattern
    // used across the rest of the app.
    // ------------------------------------------------------------------

    private function resolveDivisionIds(Request $request): \Illuminate\Support\Collection
    {
        $user = $request->user();
        $isCommissioner = $user->staffProfile?->role?->code === 'COMMISSIONER';
        $isAdmin = $user->staffProfile?->role?->code === 'ADMIN';

        if ($isCommissioner || $isAdmin) {
            return $request->filled('division_id')
                ? collect([$request->integer('division_id')])
                : Division::pluck('id');
        }

        $divisionId = $user->staffProfile?->division_id;
        abort_unless($divisionId, 403, 'Your account is not assigned to a division.');

        return collect([$divisionId]);
    }

    // ------------------------------------------------------------------
    // 1. Current Stock Report
    // ------------------------------------------------------------------

    public function stock(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildStockReportData($request)]);
    }

    public function stockPdf(Request $request): Response
    {
        $data = $this->buildStockReportData($request);
        $pdf = Pdf::loadView('reports.stock', [
            'rows' => $data,
            'showDivision' => ! $request->filled('division_id'),
            'divisionName' => $this->selectedDivisionName($request),
            'generatedAt' => now(),
        ]);

        return $pdf->download('stock-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function buildStockReportData(Request $request): \Illuminate\Support\Collection
    {
        $request->validate([
            'status' => ['sometimes', 'nullable', Rule::in(['OUT', 'LOW', 'NORMAL'])],
            'stock_status' => ['sometimes', 'array'],
            'stock_status.*' => [Rule::in(['OUT', 'LOW', 'NORMAL'])],
        ]);

        $divisionIds = $this->resolveDivisionIds($request);

        $rows = Item::query()
            ->with(['category', 'unit', 'division', 'balance'])
            ->whereIn('division_id', $divisionIds)
            ->where('is_active', true)
            ->orderBy('division_id')
            ->orderBy('name_en')
            ->get()
            ->map(fn (Item $item) => [
                'division_name' => $item->division->name_en,
                'item_code' => $item->item_code,
                'name_en' => $item->name_en,
                'category' => $item->category?->name_en,
                'unit' => $item->unit?->name_en,
                'quantity_on_hand' => (float) ($item->balance?->quantity_on_hand ?? 0),
                'reorder_level' => $item->reorder_level,
            'status' => $this->stockStatus((float) ($item->balance?->quantity_on_hand ?? 0), $item->reorder_level),
            ]);

        if ($request->filled('stock_status')) {
            return $rows->whereIn('status', $request->input('stock_status'))->values();
        }

        if ($request->filled('status')) {
            return $rows->where('status', $request->input('status'))->values();
        }

        return $rows;
    }

    private function stockStatus(float $quantity, int $reorderLevel): string
    {
        if ($quantity <= 0) return 'OUT';
        if ($quantity <= $reorderLevel) return 'LOW';
        return 'NORMAL';
    }

    // ------------------------------------------------------------------
    // 2. Issue Report
    // ------------------------------------------------------------------

    public function requesters(Request $request): JsonResponse
    {
        $divisionIds = $this->resolveDivisionIds($request);
        $requesters = StockRequest::query()
            ->with(['requester.staffProfile', 'requester.organization'])
            ->whereIn('division_id', $divisionIds)
            ->get()
            ->pluck('requester')
            ->filter()
            ->unique('id')
            ->sortBy(fn (\App\Models\User $user) => $user->name)
            ->values()
            ->map(fn (\App\Models\User $user) => ['id' => $user->id, 'name' => $user->name, 'kind' => 'USER']);

        if ($request->boolean('include_ds_offices')) {
            $dsOffices = StockRequest::query()
                ->with('dsOffice')
                ->whereIn('division_id', $divisionIds)
                ->whereNotNull('ds_office_id')
                ->get()
                ->pluck('dsOffice')
                ->filter()
                ->unique('id')
                ->map(fn (\App\Models\DsOffice $office) => [
                    'id' => $office->id,
                    'name' => $office->name_en,
                    'kind' => 'DS_OFFICE',
                ]);

            $requesters = $requesters->concat($dsOffices)->sortBy('name')->values();
        }

        return response()->json(['data' => $requesters]);
    }

    public function reportItems(Request $request): JsonResponse
    {
        $divisionIds = $this->resolveDivisionIds($request);
        $items = Item::query()
            ->whereIn('division_id', $divisionIds)
            ->orderBy('name_en')
            ->get(['id', 'item_code', 'name_en'])
            ->map(fn (Item $item) => [
                'id' => $item->id,
                'item_code' => $item->item_code,
                'name' => $item->name_en,
            ]);

        return response()->json(['data' => $items]);
    }

    public function receiptFilterOptions(Request $request): JsonResponse
    {
        $divisionIds = $this->resolveDivisionIds($request);
        $receipts = StockReceipt::query()
            ->whereIn('division_id', $divisionIds)
            ->where('status', 'CONFIRMED')
            ->get(['supplier_name', 'grn_number']);

        return response()->json([
            'suppliers' => $receipts->pluck('supplier_name')->filter()->unique()->sort()->values(),
            'grns' => $receipts->pluck('grn_number')->filter()->unique()->sort()->values(),
        ]);
    }

    public function issue(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildIssueReportData($request)]);
    }

    public function issuePdf(Request $request): Response
    {
        $data = $this->buildIssueReportData($request);
        $requesterIds = $request->input('requester_ids', []);
        $pdf = Pdf::loadView('reports.issue', [
            'rows' => $data,
            'showDivision' => ! $request->filled('division_id'),
            'showRequester' => count($requesterIds) !== 1,
            'requesterName' => $this->selectedRequesterName($request),
            'divisionName' => $this->selectedDivisionName($request),
            'from' => $request->input('date_from'),
            'to' => $request->input('date_to'),
            'generatedAt' => now(),
        ]);

        return $pdf->download('issue-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function selectedRequesterName(Request $request): ?string
    {
        $requesterIds = $request->input('requester_ids', []);
        if (count($requesterIds) !== 1) {
            return null;
        }

        $divisionIds = $this->resolveDivisionIds($request);
        $stockRequest = StockRequest::query()
            ->with(['requester.staffProfile', 'requester.organization'])
            ->whereIn('division_id', $divisionIds)
            ->where('requester_id', $requesterIds[0])
            ->first();

        return $stockRequest?->requester?->name;
    }

    private function buildIssueReportData(Request $request): \Illuminate\Support\Collection
    {
        $request->validate([
            'requester' => ['sometimes', 'nullable', 'string', 'max:255'],
            'requester_ids' => ['sometimes', 'array'],
            'requester_ids.*' => ['integer', 'exists:users,id'],
            'ds_office_ids' => ['sometimes', 'array'],
            'ds_office_ids.*' => ['integer', 'exists:ds_offices,id'],
            'item_ids' => ['sometimes', 'array'],
            'item_ids.*' => ['integer', 'exists:items,id'],
        ]);
        $divisionIds = $this->resolveDivisionIds($request);

        $query = StockMovement::with(['item', 'division', 'performer', 'stockRequest.requester.staffProfile.role', 'stockRequest.requester.organization'])
            ->whereIn('division_id', $divisionIds)
            ->where('movement_type', 'ISSUE')
            ->latest();

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }
        if ($request->filled('requester')) {
            $search = trim($request->input('requester'));
            $query->where('reference_type', 'STOCK_REQUEST');
            $query->whereHas('stockRequest.requester', function ($requesterQuery) use ($search) {
                $requesterQuery->where('username', 'like', "%{$search}%")
                    ->orWhereHas('staffProfile', fn ($profileQuery) => $profileQuery->where('full_name', 'like', "%{$search}%"))
                    ->orWhereHas('organization', fn ($organizationQuery) => $organizationQuery->where('name', 'like', "%{$search}%"));
            });
        }
        if ($request->filled('requester_ids')) {
            $requesterIds = $request->input('requester_ids');
            $query->where('reference_type', 'STOCK_REQUEST')
                ->whereHas('stockRequest', fn ($stockRequestQuery) => $stockRequestQuery->whereIn('requester_id', $requesterIds));
        }
        if ($request->filled('item_ids')) {
            $query->whereIn('item_id', $request->input('item_ids'));
        }

        return $query->get()->map(fn (StockMovement $m) => [
            'date' => $m->created_at->toDateString(),
            'division_name' => $m->division?->name_en ?? '-',
            'item_code' => $m->item->item_code,
            'item_name' => $m->item->name_en,
            'quantity' => (float) $m->quantity,
            'reference_number' => $m->reference_number,
            'performed_by' => $m->performer->name ?? $m->performer->username,
            'requester_name' => $m->stockRequest?->requester?->name ?? '-',
            'requester_position' => $m->stockRequest?->requester?->staffProfile?->role?->name_en
                ?? $m->stockRequest?->requester?->organization?->organization_kind
                ?? $m->stockRequest?->requester?->account_type
                ?? '-',
        ]);
    }

    // ------------------------------------------------------------------
    // 3. Receipt Report
    // ------------------------------------------------------------------

    public function receipt(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildReceiptReportData($request)]);
    }

    public function receiptPdf(Request $request): Response
    {
        $data = $this->buildReceiptReportData($request);
        $pdf = Pdf::loadView('reports.receipt', [
            'rows' => $data,
            'showDivision' => ! $request->filled('division_id'),
            'divisionName' => $this->selectedDivisionName($request),
            'from' => $request->input('date_from'),
            'to' => $request->input('date_to'),
            'generatedAt' => now(),
        ]);

        return $pdf->download('receipt-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function buildReceiptReportData(Request $request): \Illuminate\Support\Collection
    {
        $request->validate([
            'item_ids' => ['sometimes', 'array'],
            'item_ids.*' => ['integer', 'exists:items,id'],
            'supplier' => ['sometimes', 'nullable', 'string', 'max:255'],
            'grn_number' => ['sometimes', 'nullable', 'string', 'max:255'],
            'suppliers' => ['sometimes', 'array'],
            'suppliers.*' => ['string', 'max:255'],
            'grn_numbers' => ['sometimes', 'array'],
            'grn_numbers.*' => ['string', 'max:255'],
        ]);
        $divisionIds = $this->resolveDivisionIds($request);

        $query = StockReceipt::with(['division', 'items.item'])
            ->whereIn('division_id', $divisionIds)
            ->where('status', 'CONFIRMED')
            ->latest('confirmed_at');

        if ($request->filled('date_from')) {
            $query->whereDate('confirmed_at', '>=', $request->input('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->whereDate('confirmed_at', '<=', $request->input('date_to'));
        }
        if ($request->filled('supplier')) {
            $query->where('supplier_name', 'like', '%' . trim($request->input('supplier')) . '%');
        }
        if ($request->filled('suppliers')) {
            $query->whereIn('supplier_name', $request->input('suppliers'));
        }
        if ($request->filled('grn_number')) {
            $query->where('grn_number', 'like', '%' . trim($request->input('grn_number')) . '%');
        }
        if ($request->filled('grn_numbers')) {
            $query->whereIn('grn_number', $request->input('grn_numbers'));
        }
        if ($request->filled('item_ids')) {
            $query->whereHas('items', fn ($itemQuery) => $itemQuery->whereIn('item_id', $request->input('item_ids')));
        }

        return $query->get()->map(function (StockReceipt $r) use ($request) {
            $items = $request->filled('item_ids')
                ? $r->items->whereIn('item_id', $request->input('item_ids'))
                : $r->items;

            return [
            'grn_number' => $r->grn_number,
            'division_name' => $r->division?->name_en ?? '-',
            'supplier_name' => $r->supplier_name,
            'received_date' => $r->received_date,
            'confirmed_at' => $r->confirmed_at?->toDateString(),
            'item_count' => $items->count(),
            'total_quantity' => (float) $items->sum('quantity_received'),
            'items' => $items->map(fn ($it) => [
                'item_code' => $it->item->item_code,
                'name_en' => $it->item->name_en,
                'quantity_received' => (float) $it->quantity_received,
            ]),
            ];
        });
    }

    // ------------------------------------------------------------------
    // 4. Monthly Report
    // ------------------------------------------------------------------

    public function monthly(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildMonthlyReportData($request)]);
    }

    public function monthlyPdf(Request $request): Response
    {
        $data = $this->buildMonthlyReportData($request);
        $filters = $request->validate([
            'month' => ['required', 'integer', 'between:1,12'],
            'year' => ['required', 'integer', 'between:1900,2200'],
            'division_id' => ['sometimes', 'nullable', 'integer', 'exists:divisions,id'],
            'institution_ids' => ['sometimes', 'array'],
            'institution_ids.*' => ['integer', 'exists:organizations,id'],
            'item_ids' => ['sometimes', 'array'],
            'item_ids.*' => ['integer', 'exists:items,id'],
            'details' => ['sometimes', Rule::in(['both', 'received', 'issued'])],
            'show_transaction_details' => ['sometimes', 'boolean'],
        ]);
        $visibleDivisionIds = $this->resolveDivisionIds($request);
        $selectedDivisionId = $request->filled('division_id')
            && $visibleDivisionIds->contains((int) $filters['division_id'])
                ? (int) $filters['division_id']
                : ($visibleDivisionIds->count() === 1 ? (int) $visibleDivisionIds->first() : null);
        $pdf = Pdf::loadView('reports.monthly', [
            'divisions' => $data,
            'month' => (int) $filters['month'],
            'year' => (int) $filters['year'],
            'monthName' => CarbonImmutable::create((int) $filters['year'], (int) $filters['month'], 1)->format('F'),
            'divisionName' => $selectedDivisionId
                ? Division::find($selectedDivisionId)?->name_en
                : 'All divisions',
            'details' => $filters['details'] ?? 'both',
            'showTransactionDetails' => $request->boolean('show_transaction_details'),
            'generatedAt' => now(),
        ]);

        return $pdf->download('monthly-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function buildMonthlyReportData(Request $request): array
    {
        $filters = $request->validate([
            'month' => ['required', 'integer', 'between:1,12'],
            'year' => ['required', 'integer', 'between:1900,2200'],
            'division_id' => ['sometimes', 'nullable', 'integer', 'exists:divisions,id'],
            'institution_ids' => ['sometimes', 'array'],
            'institution_ids.*' => ['integer', 'exists:organizations,id'],
            'item_ids' => ['sometimes', 'array'],
            'item_ids.*' => ['integer', 'exists:items,id'],
            'details' => ['sometimes', Rule::in(['both', 'received', 'issued'])],
            'show_transaction_details' => ['sometimes', 'boolean'],
        ]);
        $month = (int) $filters['month'];
        $year = (int) $filters['year'];
        $from = CarbonImmutable::create($year, $month, 1)->startOfDay();
        $until = $from->addMonth();
        return $this->buildInventoryTransactionReportData($request, $from, $until);
    }

    private function buildInventoryTransactionReportData(
        Request $request,
        CarbonImmutable $from,
        CarbonImmutable $until,
    ): array {
        $divisionIds = $this->resolveDivisionIds($request);
        $groups = [];

        $receipts = StockReceipt::query()
            ->with(['division:id,name_en', 'items.item:id,item_code,name_en,unit_id', 'items.item.unit:id,name_en,symbol'])
            ->whereIn('division_id', $divisionIds)
            ->where('status', 'CONFIRMED')
            ->where('received_date', '>=', $from->toDateString())
            ->where('received_date', '<', $until->toDateString())
            ->orderBy('received_date')
            ->orderBy('id')
            ->get();

        foreach ($receipts as $receipt) {
            if ($receipt->items->isEmpty()) {
                continue;
            }

            $receiptItems = $request->filled('item_ids')
                ? $receipt->items->whereIn('item_id', $request->input('item_ids'))
                : $receipt->items;
            if ($receiptItems->isEmpty()) {
                continue;
            }

            $groups[$receipt->division_id] ??= [
                'division_id' => $receipt->division_id,
                'division_name' => $receipt->division?->name_en ?? '-',
                'received_items' => [],
                'issued_items' => [],
                'received_totals' => [],
                'issued_totals' => [],
                'receipt_subtotal' => 0,
                'receipt_vat' => 0,
                'receipt_total_with_vat' => 0,
            ];

            $calculatedSubtotal = $receipt->items->sum(
                fn ($line) => (float) $line->quantity_received * (float) ($line->unit_cost ?? 0)
            );
            $baseReceiptSubtotal = (float) $receipt->subtotal;
            if ($baseReceiptSubtotal <= 0 && $calculatedSubtotal > 0) {
                $baseReceiptSubtotal = round($calculatedSubtotal, 2);
            }
            $baseReceiptVat = (float) $receipt->vat_amount;
            if ($baseReceiptVat <= 0 && $baseReceiptSubtotal > 0 && (float) $receipt->vat_percentage > 0) {
                $baseReceiptVat = round($baseReceiptSubtotal * ((float) $receipt->vat_percentage / 100), 2);
            }
            $receiptSubtotal = $request->filled('item_ids')
                ? round($receiptItems->sum(fn ($line) => (float) $line->quantity_received * (float) ($line->unit_cost ?? 0)), 2)
                : $baseReceiptSubtotal;
            $receiptVat = $request->filled('item_ids') && $baseReceiptSubtotal > 0
                ? round($baseReceiptVat * ($receiptSubtotal / $baseReceiptSubtotal), 2)
                : $baseReceiptVat;
            $receiptTotal = (float) $receipt->total_with_vat;
            if ($request->filled('item_ids') || $receiptTotal <= 0) {
                $receiptTotal = round($receiptSubtotal + $receiptVat, 2);
            }
            $groups[$receipt->division_id]['receipt_subtotal'] += $receiptSubtotal;
            $groups[$receipt->division_id]['receipt_vat'] += $receiptVat;
            $groups[$receipt->division_id]['receipt_total_with_vat'] += $receiptTotal;

            $vatRemaining = $receiptVat;
            $lastPricedReceiptItemId = $receiptItems->whereNotNull('unit_cost')->last()?->id;
            foreach ($receiptItems as $receiptItem) {
                $item = $receiptItem->item;
                $unit = $item?->unit;
                $unitKey = $item?->unit_id ?? 'unknown';
                $unitName = $unit?->symbol ?: ($unit?->name_en ?? 'Unit not specified');
                $lineSubtotal = (float) $receiptItem->quantity_received * (float) ($receiptItem->unit_cost ?? 0);
                $lineVat = 0;
                if ($receiptItem->unit_cost !== null && $receiptSubtotal > 0) {
                    $lineVat = $receiptItem->id === $lastPricedReceiptItemId
                        ? $vatRemaining
                        : round($receiptVat * ($lineSubtotal / $receiptSubtotal), 2);
                    $vatRemaining -= $lineVat;
                }
                $groups[$receipt->division_id]['received_items'][] = [
                    'item_code' => $item?->item_code ?? '-',
                    'item_name' => $item?->name_en ?? '-',
                    'supplier_name' => $receipt->supplier_name,
                    'reference_number' => $receipt->grn_number,
                    'date' => $receipt->received_date?->toDateString(),
                    'quantity' => (float) $receiptItem->quantity_received,
                    'unit' => $unitName,
                    'total_amount_with_vat' => $receiptItem->unit_cost === null
                        ? null
                        : round($lineSubtotal + $lineVat, 2),
                ];
                $groups[$receipt->division_id]['received_totals'][$unitKey] ??= [
                    'unit' => $unitName,
                    'quantity' => 0,
                ];
                $groups[$receipt->division_id]['received_totals'][$unitKey]['quantity'] += (float) $receiptItem->quantity_received;
            }
        }

        $issues = StockMovement::query()
            ->with(['division:id,name_en', 'item:id,item_code,name_en,unit_id', 'item.unit:id,name_en,symbol', 'stockRequest:id,request_number,organization_id'])
            ->whereIn('division_id', $divisionIds)
            ->where('movement_type', 'ISSUE')
            ->where('created_at', '>=', $from)
            ->where('created_at', '<', $until)
            ->when($request->filled('item_ids'), fn ($query) => $query->whereIn('item_id', $request->input('item_ids')))
            ->when($request->filled('institution_ids'), fn ($query) => $query->whereHas('stockRequest', fn ($requestQuery) => $requestQuery->whereIn('organization_id', $request->input('institution_ids'))))
            ->orderBy('created_at')
            ->orderBy('id')
            ->get();

        foreach ($issues as $movement) {
            $groups[$movement->division_id] ??= [
                'division_id' => $movement->division_id,
                'division_name' => $movement->division?->name_en ?? '-',
                'received_items' => [],
                'issued_items' => [],
                'received_totals' => [],
                'issued_totals' => [],
                'receipt_subtotal' => 0,
                'receipt_vat' => 0,
                'receipt_total_with_vat' => 0,
            ];
            $item = $movement->item;
            $unit = $item?->unit;
            $unitKey = $item?->unit_id ?? 'unknown';
            $unitName = $unit?->symbol ?: ($unit?->name_en ?? 'Unit not specified');
            $groups[$movement->division_id]['issued_items'][] = [
                'item_code' => $item?->item_code ?? '-',
                'item_name' => $item?->name_en ?? '-',
                'quantity' => (float) $movement->quantity,
                'unit' => $unitName,
                'date' => $movement->created_at?->toDateString(),
                'reference_number' => $movement->reference_number
                    ?? ($movement->reference_type === 'STOCK_REQUEST' ? $movement->stockRequest?->request_number : null),
            ];
            $groups[$movement->division_id]['issued_totals'][$unitKey] ??= [
                'unit' => $unitName,
                'quantity' => 0,
            ];
            $groups[$movement->division_id]['issued_totals'][$unitKey]['quantity'] += (float) $movement->quantity;
        }

        foreach ($groups as &$group) {
            $group['received_totals'] = array_values($group['received_totals']);
            $group['issued_totals'] = array_values($group['issued_totals']);
            $details = $request->input('details', 'both');
            if ($details === 'received') {
                $group['issued_items'] = [];
                $group['issued_totals'] = [];
            } elseif ($details === 'issued') {
                $group['received_items'] = [];
                $group['received_totals'] = [];
                $group['receipt_subtotal'] = 0;
                $group['receipt_vat'] = 0;
                $group['receipt_total_with_vat'] = 0;
            }
        }
        unset($group);

        if ($request->input('details') === 'received') {
            $groups = array_filter($groups, fn (array $group) => count($group['received_items']) > 0);
        } elseif ($request->input('details') === 'issued') {
            $groups = array_filter($groups, fn (array $group) => count($group['issued_items']) > 0);
        }

        $groups = array_values($groups);
        usort($groups, fn (array $left, array $right) => strcasecmp($left['division_name'], $right['division_name']));

        return $groups;
    }

    // ------------------------------------------------------------------
    // 5. Annual Report
    // ------------------------------------------------------------------

    public function annual(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildAnnualReportData($request)]);
    }

    public function annualPdf(Request $request): Response
    {
        $data = $this->buildAnnualReportData($request);
        $filters = $request->validate([
            'year' => ['required', 'integer', 'between:1900,2200'],
            'division_id' => ['sometimes', 'nullable', 'integer', 'exists:divisions,id'],
            'institution_ids' => ['sometimes', 'array'],
            'institution_ids.*' => ['integer', 'exists:organizations,id'],
            'item_ids' => ['sometimes', 'array'],
            'item_ids.*' => ['integer', 'exists:items,id'],
            'details' => ['sometimes', Rule::in(['both', 'received', 'issued'])],
            'show_transaction_details' => ['sometimes', 'boolean'],
        ]);
        $visibleDivisionIds = $this->resolveDivisionIds($request);
        $selectedDivisionId = $request->filled('division_id')
            && $visibleDivisionIds->contains((int) $filters['division_id'])
                ? (int) $filters['division_id']
                : ($visibleDivisionIds->count() === 1 ? (int) $visibleDivisionIds->first() : null);
        $pdf = Pdf::loadView('reports.annual', [
            'divisions' => $data,
            'year' => (int) $filters['year'],
            'divisionName' => $selectedDivisionId
                ? Division::find($selectedDivisionId)?->name_en
                : 'All divisions',
            'details' => $filters['details'] ?? 'both',
            'showTransactionDetails' => $request->boolean('show_transaction_details'),
            'generatedAt' => now(),
        ]);

        return $pdf->download('annual-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function buildAnnualReportData(Request $request): array
    {
        $filters = $request->validate([
            'year' => ['required', 'integer', 'between:1900,2200'],
            'division_id' => ['sometimes', 'nullable', 'integer', 'exists:divisions,id'],
            'institution_ids' => ['sometimes', 'array'],
            'institution_ids.*' => ['integer', 'exists:organizations,id'],
            'item_ids' => ['sometimes', 'array'],
            'item_ids.*' => ['integer', 'exists:items,id'],
            'details' => ['sometimes', Rule::in(['both', 'received', 'issued'])],
            'show_transaction_details' => ['sometimes', 'boolean'],
        ]);
        $from = CarbonImmutable::create((int) $filters['year'], 1, 1)->startOfDay();
        $until = $from->addYear();

        return $this->buildInventoryTransactionReportData($request, $from, $until);
    }

    // ------------------------------------------------------------------
    // 6. Officer / DS Office Request Report
    // ------------------------------------------------------------------

    public function officerRequests(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildOfficerReportData($request)]);
    }

    public function officerRequestsPdf(Request $request): Response
    {
        $data = $this->buildOfficerReportData($request);
        $pdf = Pdf::loadView('reports.officer-requests', [
            'groups' => $data,
            'showDivision' => ! $request->filled('division_id'),
            'divisionName' => $this->selectedDivisionName($request),
            'from' => $request->input('date_from'),
            'to' => $request->input('date_to'),
            'generatedAt' => now(),
        ]);

        return $pdf->download('officer-institution-ds-office-request-report-' . now()->format('Y-m-d') . '.pdf');
    }

    private function buildOfficerReportData(Request $request): \Illuminate\Support\Collection
    {
        $request->validate([
            'context_type' => ['sometimes', 'nullable', Rule::in(['PERSONAL', 'SECTION_COMMON', 'INSTITUTION', 'DS_OFFICE'])],
            'requester_ids' => ['sometimes', 'array'],
            'requester_ids.*' => ['integer', 'exists:users,id'],
        ]);
        $divisionIds = $this->resolveDivisionIds($request);

        $query = StockRequest::with(['division', 'requester.staffProfile', 'requester.organization', 'dsOffice', 'items.item'])
            ->whereIn('division_id', $divisionIds)
            ->latest();

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('context_type')) {
            $query->where('request_context', $request->input('context_type'));
        }
        if ($request->filled('requester_ids') || $request->filled('ds_office_ids')) {
            $requesterIds = $request->input('requester_ids', []);
            $dsOfficeIds = $request->input('ds_office_ids', []);
            $query->where(function ($query) use ($requesterIds, $dsOfficeIds) {
                if ($requesterIds) {
                    $query->whereIn('requester_id', $requesterIds);
                }
                if ($dsOfficeIds) {
                    $query->when($requesterIds, fn ($query) => $query->orWhereIn('ds_office_id', $dsOfficeIds), fn ($query) => $query->whereIn('ds_office_id', $dsOfficeIds));
                }
            });
        }

        $requests = $query->get();

        return $requests
            ->groupBy(fn (StockRequest $r) => $r->division_id . '-' . $r->requester_id)
            ->map(function ($group) {
                $first = $group->first();
                $officerName = $first->dsOffice?->name_en
                    ?? $first->requester->organization?->name
                    ?? $first->requester->name
                    ?? $first->requester->username;
                return [
                    'officer_name' => $officerName,
                    'division_name' => $first->division?->name_en,
                    'requests' => $group->map(fn (StockRequest $r) => [
                        'request_number' => $r->request_number,
                        'division_name' => $r->division?->name_en,
                        'request_context' => $r->request_context,
                        'status' => $r->status,
                        'submitted_at' => $r->submitted_at?->toDateString(),
                        'item_count' => $r->items->count(),
                        'items' => $r->items->map(fn ($it) => [
                            'item_code' => $it->item->item_code,
                            'name_en' => $it->item->name_en,
                            'quantity_requested' => (float) $it->quantity_requested,
                        ])->values(),
                    ])->values(),
                ];
            })
            ->values();
    }
}
