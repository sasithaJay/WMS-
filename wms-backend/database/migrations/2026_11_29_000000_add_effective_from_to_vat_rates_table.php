<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vat_rates', function (Blueprint $table) {
            $table->date('effective_from')->nullable()->after('reviewed_at');
        });

        DB::table('vat_rates')
            ->where('status', 'APPROVED')
            ->whereNull('effective_from')
            ->whereNotNull('reviewed_at')
            ->update(['effective_from' => DB::raw('DATE(reviewed_at)')]);
    }

    public function down(): void
    {
        Schema::table('vat_rates', function (Blueprint $table) {
            $table->dropColumn('effective_from');
        });
    }
};
