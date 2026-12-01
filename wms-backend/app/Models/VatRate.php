<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VatRate extends Model
{
    protected $fillable = [
        'percentage',
        'status',
        'requested_by',
        'reviewed_by',
        'reviewed_at',
        'effective_from',
        'review_comment',
    ];

    protected function casts(): array
    {
        return [
            'percentage' => 'decimal:2',
            'reviewed_at' => 'datetime',
            'effective_from' => 'date',
        ];
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * The currently active VAT percentage — the most recently approved rate.
     * Returns 0 if no rate has ever been approved.
     */
    public static function currentPercentage(?string $forDate = null): float
    {
        $date = $forDate ?? now()->toDateString();
        $latest = self::where('status', 'APPROVED')
            ->where(function ($query) use ($date) {
                $query->whereNull('effective_from')
                    ->orWhereDate('effective_from', '<=', $date);
            })
            ->orderByRaw('effective_from IS NULL')
            ->orderByDesc('effective_from')
            ->orderByDesc('reviewed_at')
            ->first();

        return $latest ? (float) $latest->percentage : 0.0;
    }
}
