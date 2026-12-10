<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('telephony_accounts', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            // Enforce strictly ONE central provider account per organization
            $table->foreignId('organization_id')->unique()->constrained('organizations')->cascadeOnDelete();
            $table->string('provider', 32)->default('mock');
            $table->string('account_reference')->nullable();
            $table->text('encrypted_credentials')->nullable();
            $table->string('status', 24)->default('active');
            $table->timestamp('last_health_check_at')->nullable();
            $table->timestamps();
        });

        Schema::create('virtual_numbers', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->foreignId('organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('telephony_account_id')->constrained('telephony_accounts')->cascadeOnDelete();
            $table->string('phone_number', 32);
            $table->string('purpose', 16); // incoming | outgoing
            $table->string('status', 24)->default('active');
            $table->timestamps();

            // Strictly enforce one incoming and one outgoing central virtual number per organization
            $table->unique(['organization_id', 'purpose']);
        });

        Schema::create('calls', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->foreignId('organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->foreignId('lead_id')->nullable()->constrained('leads')->nullOnDelete();
            $table->foreignId('extension_id')->nullable()->constrained('extensions')->nullOnDelete();
            $table->foreignId('virtual_number_id')->nullable()->constrained('virtual_numbers')->nullOnDelete();
            $table->string('provider_call_id', 120)->nullable()->index();
            $table->string('direction', 16)->index(); // inbound | outbound
            $table->string('from_number', 32);
            $table->string('to_number', 32);
            $table->string('status', 24)->default('initiated')->index();
            $table->timestamp('started_at')->nullable()->index();
            $table->timestamp('answered_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->string('recording_status', 24)->default('pending');
            $table->string('failure_reason')->nullable();
            $table->boolean('is_simulated')->default(true);
            $table->timestamps();

            $table->index(['organization_id', 'branch_id', 'started_at']);
            $table->index(['user_id', 'status']);
        });

        Schema::create('call_recordings', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->foreignId('call_id')->unique()->constrained('calls')->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->cascadeOnDelete();
            $table->string('provider_recording_id', 120)->nullable();
            $table->string('storage_disk', 32)->default('local');
            $table->string('storage_key');
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->unsignedBigInteger('file_size')->default(0);
            $table->string('status', 24)->default('available')->index();
            $table->timestamp('recorded_at')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'branch_id', 'recorded_at']);
        });

        Schema::create('call_dispositions', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            // Enforce one final disposition per call
            $table->foreignId('call_id')->unique()->constrained('calls')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('outcome', 40)->index();
            $table->text('notes')->nullable();
            $table->string('lead_status', 32)->nullable();
            $table->boolean('follow_up_required')->default(false);
            $table->timestamp('follow_up_at')->nullable();
            $table->timestamps();
        });

        Schema::create('call_routing_rules', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->foreignId('organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained('branches')->cascadeOnDelete();
            $table->string('routing_type', 40); // assigned_employee|branch_queue|team_queue|round_robin|available_agent|default_fallback
            $table->unsignedSmallInteger('priority')->default(10);
            $table->json('configuration')->nullable();
            $table->string('status', 24)->default('active');
            $table->timestamps();

            $table->index(['organization_id', 'priority']);
        });

        Schema::create('webhook_events', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->string('provider', 32);
            $table->string('external_event_id', 160);
            $table->string('event_type', 64);
            $table->json('sanitized_payload');
            $table->string('processing_status', 24)->default('received')->index();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();

            $table->unique(['provider', 'external_event_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('webhook_events');
        Schema::dropIfExists('call_routing_rules');
        Schema::dropIfExists('call_dispositions');
        Schema::dropIfExists('call_recordings');
        Schema::dropIfExists('calls');
        Schema::dropIfExists('virtual_numbers');
        Schema::dropIfExists('telephony_accounts');
    }
};
