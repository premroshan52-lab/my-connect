<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('call_recordings', function (Blueprint $table) {
            if (! Schema::hasColumn('call_recordings', 'provider')) {
                $table->string('provider', 32)->nullable()->after('branch_id');
            }
            if (! Schema::hasColumn('call_recordings', 'mime_type')) {
                $table->string('mime_type', 64)->nullable()->after('file_size');
            }
            if (! Schema::hasColumn('call_recordings', 'expires_at')) {
                $table->timestamp('expires_at')->nullable()->index()->after('recorded_at');
            }
            if (! Schema::hasColumn('call_recordings', 'failure_reason')) {
                $table->string('failure_reason')->nullable()->after('status');
            }
            if (! Schema::hasColumn('call_recordings', 'consent_reference')) {
                $table->string('consent_reference', 120)->nullable()->after('failure_reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('call_recordings', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('call_recordings', 'provider') ? 'provider' : null,
                Schema::hasColumn('call_recordings', 'mime_type') ? 'mime_type' : null,
                Schema::hasColumn('call_recordings', 'expires_at') ? 'expires_at' : null,
                Schema::hasColumn('call_recordings', 'failure_reason') ? 'failure_reason' : null,
                Schema::hasColumn('call_recordings', 'consent_reference') ? 'consent_reference' : null,
            ]);
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
