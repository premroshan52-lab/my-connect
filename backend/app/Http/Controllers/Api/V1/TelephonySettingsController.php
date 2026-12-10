<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\VirtualNumberPurpose;
use App\Http\Controllers\Controller;
use App\Models\TelephonyAccount;
use App\Models\VirtualNumber;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TelephonySettingsController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function show(Request $request): JsonResponse
    {
        $actor = $request->user();
        $account = TelephonyAccount::where('organization_id', $actor->organization_id)
            ->with('virtualNumbers')
            ->first();

        if (! $account) {
            return ApiResponse::success(null, 'No telephony provider configured');
        }

        $incoming = $account->virtualNumbers->firstWhere('purpose', VirtualNumberPurpose::Incoming->value);
        $outgoing = $account->virtualNumbers->firstWhere('purpose', VirtualNumberPurpose::Outgoing->value);

        return ApiResponse::success([
            'provider' => $account->provider,
            'providerName' => match ($account->provider) {
                'exotel' => 'Exotel Cloud Telephony',
                'plivo' => 'Plivo Voice API',
                default => 'MY CONNECT Mock SIP Engine (Simulated)',
            },
            'accountReference' => $account->account_reference,
            'sipDomain' => 'sip-core.myconnect.internal',
            'region' => 'Multi-POP Enterprise',
            'codec' => 'Opus 48kHz',
            'recordingEncryption' => 'AES-256-GCM',
            'failoverEnabled' => true,
            'healthStatus' => $account->status === 'active' ? 'healthy' : 'degraded',
            'isSimulated' => $account->provider === 'mock',
            'lastSyncedAt' => ($account->last_health_check_at ?? $account->updated_at)?->toIso8601String(),
            'virtualSlots' => [
                [
                    'slot' => 1,
                    'purpose' => 'incoming',
                    'label' => 'Central Virtual Slot #1 — Incoming DID',
                    'didNumber' => $incoming?->phone_number ?? '',
                    'providerRoute' => 'CENTRAL-INCOMING-01',
                    'status' => $incoming?->status ?? 'active',
                    'concurrentChannels' => 0,
                    'maxChannels' => 100,
                ],
                [
                    'slot' => 2,
                    'purpose' => 'outgoing',
                    'label' => 'Central Virtual Slot #2 — Outgoing DID',
                    'didNumber' => $outgoing?->phone_number ?? '',
                    'providerRoute' => 'CENTRAL-OUTGOING-02',
                    'status' => $outgoing?->status ?? 'active',
                    'concurrentChannels' => 0,
                    'maxChannels' => 100,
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

        DB::transaction(function () use ($actor, $validated, &$account) {
            $account = TelephonyAccount::updateOrCreate(
                ['organization_id' => $actor->organization_id],
                [
                    'provider' => $validated['provider'],
                    'account_reference' => $validated['account_reference'] ?? 'MC-CENTRAL-01',
                    'encrypted_credentials' => $validated['credentials'] ?? ($account?->encrypted_credentials ?? ['mode' => $validated['provider']]),
                    'status' => $validated['status'] ?? 'active',
                    'last_health_check_at' => now(),
                ]
            );

            // Strictly maintain ONLY 2 virtual numbers: one incoming, one outgoing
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
}
