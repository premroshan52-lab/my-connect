<?php

namespace App\Console\Commands;

use App\Models\CallRecording;
use App\Services\Audit\AuditService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class ExpireRecordingsCommand extends Command
{
    protected $signature = 'myconnect:expire-recordings';

    protected $description = 'Delete expired call recording files according to retention policy.';

    public function handle(AuditService $audit): int
    {
        $expired = CallRecording::with('call')
            ->where('status', 'available')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->get();

        foreach ($expired as $recording) {
            $disk = $recording->storage_disk ?: 'local';
            if ($recording->storage_key && Storage::disk($disk)->exists($recording->storage_key)) {
                Storage::disk($disk)->delete($recording->storage_key);
            }

            $recording->update([
                'status' => 'expired',
                'storage_key' => '',
                'file_size' => 0,
            ]);

            if ($recording->call) {
                $recording->call->update(['recording_status' => 'expired']);
            }

            $audit->log(null, 'recording.expired', $recording, [
                'call_id' => $recording->call_id,
            ]);
        }

        return self::SUCCESS;
    }
}
