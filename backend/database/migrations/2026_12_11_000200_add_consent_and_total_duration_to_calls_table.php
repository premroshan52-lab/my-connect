<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('calls', function (Blueprint $table) {
            if (! Schema::hasColumn('calls', 'total_duration_seconds')) {
                $table->unsignedInteger('total_duration_seconds')->default(0)->after('duration_seconds');
            }
            if (! Schema::hasColumn('calls', 'recording_consent_acknowledged')) {
                $table->boolean('recording_consent_acknowledged')->default(false)->after('recording_status');
            }
            if (! Schema::hasColumn('calls', 'recording_consent_reference')) {
                $table->string('recording_consent_reference', 120)->nullable()->after('recording_consent_acknowledged');
            }
            if (! Schema::hasColumn('calls', 'recording_consented_at')) {
                $table->timestamp('recording_consented_at')->nullable()->after('recording_consent_reference');
            }
        });
    }

    public function down(): void
    {
        Schema::table('calls', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('calls', 'total_duration_seconds') ? 'total_duration_seconds' : null,
                Schema::hasColumn('calls', 'recording_consent_acknowledged') ? 'recording_consent_acknowledged' : null,
                Schema::hasColumn('calls', 'recording_consent_reference') ? 'recording_consent_reference' : null,
                Schema::hasColumn('calls', 'recording_consented_at') ? 'recording_consented_at' : null,
            ]);
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
