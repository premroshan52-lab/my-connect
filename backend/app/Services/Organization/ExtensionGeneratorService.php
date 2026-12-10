<?php

namespace App\Services\Organization;

use App\Models\Extension;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ExtensionGeneratorService
{
    /**
     * Transaction-safe unique extension generator within an organization.
     */
    public function assignNextExtension(User $user, ?string $preferredExtension = null): Extension
    {
        return DB::transaction(function () use ($user, $preferredExtension) {
            if ($user->extension) {
                return $user->extension;
            }

            if ($preferredExtension !== null) {
                $exists = Extension::where('organization_id', $user->organization_id)
                    ->where('extension_number', $preferredExtension)
                    ->lockForUpdate()
                    ->exists();

                if (! $exists) {
                    $ext = Extension::create([
                        'organization_id' => $user->organization_id,
                        'user_id' => $user->id,
                        'extension_number' => $preferredExtension,
                        'sip_reference' => sprintf('sip:ext%s@myconnect.internal', $preferredExtension),
                        'status' => 'active',
                    ]);
                    $user->setRelation('extension', $ext);
                    return $ext;
                }
            }

            $maxNumeric = (int) Extension::where('organization_id', $user->organization_id)
                ->lockForUpdate()
                ->selectRaw('MAX(CAST(extension_number AS UNSIGNED)) as max_ext')
                ->value('max_ext');

            $nextNumber = max(100, $maxNumeric + 1);
            while (
                Extension::where('organization_id', $user->organization_id)
                    ->where('extension_number', (string) $nextNumber)
                    ->exists()
            ) {
                $nextNumber++;
            }

            $extString = (string) $nextNumber;

            $ext = Extension::create([
                'organization_id' => $user->organization_id,
                'user_id' => $user->id,
                'extension_number' => $extString,
                'sip_reference' => sprintf('sip:ext%s@myconnect.internal', $extString),
                'status' => 'active',
            ]);
            $user->setRelation('extension', $ext);

            return $ext;
        });
    }
}
