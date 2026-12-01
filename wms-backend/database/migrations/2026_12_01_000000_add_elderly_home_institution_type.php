<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('institution_types')) {
            return;
        }

        $typeId = DB::table('institution_types')->where('code', 'ELDERLY_HOME')->value('id');
        if (! $typeId) {
            $typeId = DB::table('institution_types')->insertGetId([
                'name_en' => 'Elderly Home',
                'name_si' => 'වැඩිහිටි නිවාසය',
                'code' => 'ELDERLY_HOME',
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $socialServicesDivisionId = DB::table('divisions')
            ->where('code', 'SOCIAL_SERVICES')
            ->value('id');

        if ($socialServicesDivisionId && Schema::hasTable('organizations') && Schema::hasTable('institutions')) {
            $institutionNames = DB::table('institutions')
                ->where('division_id', $socialServicesDivisionId)
                ->pluck('name_en');

            DB::table('organizations')
                ->where('division_id', $socialServicesDivisionId)
                ->where('organization_kind', 'INSTITUTION')
                ->whereIn('name', $institutionNames)
                ->update(['institution_type_id' => $typeId, 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        // Keep the type and assignments so existing organization data remains valid.
    }
};
