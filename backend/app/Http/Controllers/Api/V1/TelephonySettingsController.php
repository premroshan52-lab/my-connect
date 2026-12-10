<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\VirtualNumberPurpose;
use App\Http\Controllers\Controller;
use App\Models\TelephonyAccount;
use App\Models\VirtualNumber;
use App\Services\Audit\AuditService;
use App\Services\Telephony\TelephonyManager;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class TelephonySettingsController extends Controller
{
    public function __construct(
        private readonly AuditService $audit,
        private readonly TelephonyManager $telephony,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $actor = $request->user();
        $account = TelephonyAccount::where('organization_id', $actor->organization_id)
            ->with('virtualNumbers')
            ->first();

        if (! $account) {
            return ApiResponse::success([
                'provider' => null,
                'providerName' => 'Not configured',
                'serviceStatus' => 'configuration_required',
                'statusLabel' => 'Configuration required',
                'supportsMidCallControls' => false,
                'hasCredentials' => false,
                'isSimulated' => false,
                'recordingEncryption' => 'AES-256-GCM',
                'recordingRetentionDays' => config('telephony.recording_retention_days', 90),
                'virtualSlots' => [],
            ], 'Calling service is not configured');
        }

        $incoming = $account->virtualNumbers->firstWhere('purpose', VirtualNumberPurpose::Incoming->value);
        $outgoing = $account->virtualNumbers->firstWhere('purpose', VirtualNumberPurpose::Outgoing->value);
        $providerImpl = $this->telephony->resolve($account);
        $creds = $account->encrypted_credentials ?? [];

        $hasCredentials = match ($account->provider) {
            'exotel' => ! empty($creds['account_sid'] ?? config('telephony.exotel.account_sid'))
                && ! empty($creds['api_key'] ?? config('telephony.exotel.api_key'))
                && ! empty($creds['api_token'] ?? config('telephony.exotel.api_token')),
            'plivo' => ! empty($creds['auth_id'] ?? config('telephony.plivo.auth_id'))
                && ! empty($creds['auth_token'] ?? config('telephony.plivo.auth_token')),
            'mock' => true,
            default => false,
        };

        $hasNumbers = $incoming !== null && $outgoing !== null
            && trim((string) $incoming->phone_number) !== ''
            && trim((string) $outgoing->phone_number) !== '';

        $serviceStatus = match (true) {
            $account->provider === 'mock' => 'simulation_mode',
            ! $hasCredentials || ! $hasNumbers => 'configuration_required',
            $account->status === 'active' => 'calling_available',
            default => 'calling_unavailable',
        };

        $statusLabel = match ($serviceStatus) {
            'calling_available' => 'Calling available',
            'calling_unavailable' => 'Calling unavailable',
            'simulation_mode' => 'Simulation mode',
            default => 'Configuration required',
        };

        return ApiResponse::success([
            'provider' => $account->provider,
            'providerName' => match ($account->provider) {
                'exotel' => 'Exotel Cloud Telephony',
                'plivo' => 'Plivo Voice API',
                default => 'Development Simulation Provider',
            },
            'accountReference' => $account->account_reference,
            'serviceStatus' => $serviceStatus,
            'statusLabel' => $statusLabel,
            'supportsMidCallControls' => $providerImpl->supportsMidCallControls(),
            'hasCredentials' => $hasCredentials,
            'isSimulated' => $providerImpl->isSimulated(),
            'healthStatus' => $account->status === 'active' && ($hasCredentials || $account->provider === 'mock') ? 'healthy' : 'degraded',
            'recordingEncryption' => 'AES-256-GCM',
            'recordingRetentionDays' => config('telephony.recording_retention_days', 90),
            'webhookUrls' => $actor->isSuperAdmin() ? [
                'exotel' => url('/api/webhooks/exotel'),
                'plivo' => url('/api/webhooks/plivo'),
            ] : null,
            'lastSyncedAt' => ($account->last_health_check_at ?? $account->updated_at)?->toIso8601String(),
            'virtualSlots' => [
                [
                    'slot' => 1,
                    'purpose' => 'incoming',
                    'label' => 'Incoming virtual line',
                    'didNumber' => $incoming?->phone_number ?? '',
                    'providerRoute' => 'CENTRAL-INCOMING-01',
                    'status' => $incoming?->status ?? 'inactive',
                ],
                [
                    'slot' => 2,
                    'purpose' => 'outgoing',
                    'label' => 'Outgoing virtual line',
                    'didNumber' => $outgoing?->phone_number ?? '',
                    'providerRoute' => 'CENTRAL-OUTGOING-02',
                    'status' => $outgoing?->status ?? 'inactive',
                ],
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $actor = $request->user();
        $account = TelephonyAccount::where('organization_id', $actor->organization_id)->first();
        $this->authorize('configure', [TelephonyAccount::class, $account]);

        $validated = $request->validate([
            'provider' => ['required', 'in:mock,exotel,plivo'],
            'account_reference' => ['nullable', 'string', 'max:120'],
            'credentials' => ['sometimes', 'array'],
            'incoming_number' => ['required', 'string', 'max:32'],
            'outgoing_number' => ['required', 'string', 'max:32'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        if (app()->environment('production') && $validated['provider'] === 'mock') {
            return ApiResponse::error('Simulated mock telephony cannot be enabled in production.', [
                'provider' => ['Select a production provider (Exotel or Plivo).'],
            ], 422);
        }

        DB::transaction(function () use ($actor, $validated, &$account) {
            $existingCreds = $account?->encrypted_credentials ?? [];
            $incomingCreds = array_filter(
                $validated['credentials'] ?? [],
                fn ($v) => $v !== null && $v !== ''
            );
            $mergedCreds = array_merge($existingCreds, $incomingCreds);

            $account = TelephonyAccount::updateOrCreate(
                ['organization_id' => $actor->organization_id],
                [
                    'provider' => $validated['provider'],
                    'account_reference' => $validated['account_reference'] ?? 'MC-CENTRAL-01',
                    'encrypted_credentials' => $mergedCreds ?: ['mode' => $validated['provider']],
                    'status' => $validated['status'] ?? 'active',
                    'last_health_check_at' => now(),
                ]
            );

            VirtualNumber::updateOrCreate(
                ['organization_id' => $actor->organization_id, 'purpose' => VirtualNumberPurpose::Incoming->value],
                [
                    'telephony_account_id' => $account->id,
                    'phone_number' => $validated['incoming_number'],
                    'status' => 'active',
                ]
            );

            VirtualNumber::updateOrCreate(
                ['organization_id' => $actor->organization_id, 'purpose' => VirtualNumberPurpose::Outgoing->value],
                [
                    'telephony_account_id' => $account->id,
                    'phone_number' => $validated['outgoing_number'],
                    'status' => 'active',
                ]
            );

            $this->audit->log($actor, 'telephony.configured', $account, [
                'provider' => $validated['provider'],
            ]);
        });

        return $this->show($request);
    }

    public function verify(Request $request): JsonResponse
    {
        $actor = $request->user();
        $account = TelephonyAccount::where('organization_id', $actor->organization_id)->first();
        $this->authorize('configure', [TelephonyAccount::class, $account]);

        if (! $account) {
            return ApiResponse::error('Calling service is not configured.', null, 422);
        }

        $creds = $account->encrypted_credentials ?? [];
        $start = microtime(true);

        if ($account->provider === 'mock') {
            $account->update(['last_health_check_at' => now()]);
            return ApiResponse::success([
                'provider' => 'mock',
                'reachable' => true,
                'is_simulated' => true,
                'latency_ms' => null,
                'message' => 'Development simulation provider is active. No external carrier calls are placed.',
            ]);
        }

        if ($account->provider === 'exotel') {
            $sid = $creds['account_sid'] ?? config('telephony.exotel.account_sid');
            $key = $creds['api_key'] ?? config('telephony.exotel.api_key');
            $token = $creds['api_token'] ?? config('telephony.exotel.api_token');
            $sub = $creds['subdomain'] ?? config('telephony.exotel.subdomain', 'api.exotel.com');

            if (! $sid || ! $key || ! $token) {
                return ApiResponse::error('Exotel credentials are incomplete.', null, 422);
            }

            $res = Http::withBasicAuth($key, $token)->timeout(8)->get("https://{$sub}/v1/Accounts/{$sid}.json");
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $account->update(['last_health_check_at' => now()]);

            return ApiResponse::success([
                'provider' => 'exotel',
                'reachable' => $res->successful(),
                'is_simulated' => false,
                'latency_ms' => $latencyMs,
                'message' => $res->successful() ? 'Exotel API verified.' : "Exotel returned HTTP {$res->status()}.",
            ]);
        }

        $authId = $creds['auth_id'] ?? config('telephony.plivo.auth_id');
        $authToken = $creds['auth_token'] ?? config('telephony.plivo.auth_token');
        if (! $authId || ! $authToken) {
            return ApiResponse::error('Plivo credentials are incomplete.', null, 422);
        }

        $res = Http::withBasicAuth($authId, $authToken)->timeout(8)->get("https://api.plivo.com/v1/Account/{$authId}/");
        $latencyMs = (int) round((microtime(true) - $start) * 1000);
        $account->update(['last_health_check_at' => now()]);

        return ApiResponse::success([
            'provider' => 'plivo',
            'reachable' => $res->successful(),
            'is_simulated' => false,
            'latency_ms' => $latencyMs,
            'message' => $res->successful() ? 'Plivo API verified.' : "Plivo returned HTTP {$res->status()}.",
        ]);
    }
}
