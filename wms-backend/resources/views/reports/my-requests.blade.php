<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 10px; color: #1e293b; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        .meta { color: #64748b; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { text-align: left; vertical-align: top; padding: 7px; border: 1px solid #cbd5e1; }
        th { background: #f1f5f9; text-transform: uppercase; font-size: 9px; }
        .items div, .approvers div { margin-bottom: 3px; }
    </style>
</head>
<body>
    @include('reports._department-header')
    <h1>My Request Report</h1>
    <div class="meta">
        {{ $requesterName }} · Generated {{ $generatedAt->format('F j, Y g:i A') }}
        @if (!empty($filters['date_from']) || !empty($filters['date_to']))
            · Date: {{ $filters['date_from'] ?? 'Any' }} to {{ $filters['date_to'] ?? 'Any' }}
        @endif
        @if (!empty($filters['status'])) · Status: {{ str_replace('_', ' ', $filters['status']) }} @endif
    </div>
    <table>
        <thead>
            <tr><th>Reference Number</th><th>Date</th><th>Item</th><th>Quantity</th><th>Status</th><th>Approved By</th></tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>
                    <td>{{ $row['reference_number'] }}</td>
                    <td>{{ $row['date'] ?? '—' }}</td>
                    <td class="items">@foreach ($row['items'] as $item)<div>{{ $item['name'] }}</div>@endforeach</td>
                    <td class="items">@foreach ($row['items'] as $item)<div>{{ rtrim(rtrim(number_format((float) $item['quantity'], 3, '.', ','), '0'), '.') }}</div>@endforeach</td>
                    <td>{{ str_replace('_', ' ', $row['status']) }}</td>
                    <td class="approvers">@forelse ($row['approved_by'] as $approver)<div>{{ $approver['name'] }} ({{ $approver['position'] }})</div>@empty — @endforelse</td>
                </tr>
            @empty
                <tr><td colspan="6">No requests match these filters.</td></tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
