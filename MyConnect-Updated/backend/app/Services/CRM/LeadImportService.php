<?php

namespace App\Services\CRM;

use App\Enums\LeadStatus;
use App\Jobs\ProcessLeadImportJob;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\ImportJob;
use App\Models\Lead;
use App\Models\LeadActivity;
use App\Models\User;
use App\Support\CsvSanitizer;
use App\Support\PhoneNormalizer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\IOFactory;

class LeadImportService
{
    public function preview(User $actor, UploadedFile $file, ?int $requestedBranchId = null): array
    {
        $branchId = $actor->isSuperAdmin() && $requestedBranchId
            ? $requestedBranchId
            : (int) $actor->branch_id;

        Branch::where('organization_id', $actor->organization_id)->findOrFail($branchId);

        $storageKey = $file->store('imports', 'local');
        $fullPath = Storage::disk('local')->path($storageKey);

        $rows = $this->readSpreadsheetRows($fullPath);
        $headers = $rows[0] ?? [];
        $dataRows = array_slice($rows, 1);

        $sample = [];
        $invalidCount = 0;
        $duplicateCount = 0;

        foreach (array_slice($dataRows, 0, 25) as $idx => $row) {
            $assoc = $this->combineRow($headers, $row);
            $phone = PhoneNormalizer::normalize((string) ($assoc['phone'] ?? $assoc['Phone'] ?? $assoc['Mobile'] ?? ''));
            $isValidPhone = PhoneNormalizer::isValid($phone);
            $isDuplicate = $isValidPhone && Customer::where('organization_id', $actor->organization_id)
                ->where('phone', $phone)
                ->exists();

            if (! $isValidPhone) {
                $invalidCount++;
            }
            if ($isDuplicate) {
                $duplicateCount++;
            }

            $sample[] = [
                'row_number' => $idx + 2,
                'raw' => $assoc,
                'normalized_phone' => $phone,
                'valid' => $isValidPhone,
                'duplicate' => $isDuplicate,
            ];
        }

        return [
            'storage_key' => $storageKey,
            'filename' => $file->getClientOriginalName(),
            'branch_id' => $branchId,
            'headers' => $headers,
            'total_rows' => count($dataRows),
            'sample_invalid_count' => $invalidCount,
            'sample_duplicate_count' => $duplicateCount,
            'preview_rows' => $sample,
        ];
    }

    public function confirm(
        User $actor,
        string $storageKey,
        string $filename,
        int $requestedBranchId,
        array $columnMapping,
        bool $runSync = false,
    ): ImportJob {
        $branchId = $actor->isSuperAdmin() ? $requestedBranchId : (int) $actor->branch_id;
        Branch::where('organization_id', $actor->organization_id)->findOrFail($branchId);

        $fullPath = Storage::disk('local')->path($storageKey);
        $rows = $this->readSpreadsheetRows($fullPath);
        $totalRows = max(0, count($rows) - 1);

        $importJob = ImportJob::create([
            'organization_id' => $actor->organization_id,
            'branch_id' => $branchId,
            'user_id' => $actor->id,
            'filename' => $filename,
            'storage_key' => $storageKey,
            'status' => 'queued',
            'total_rows' => $totalRows,
            'column_mapping' => $columnMapping,
        ]);

        if ($runSync || config('queue.default') === 'sync') {
            $this->processImportJob($importJob);
        } else {
            ProcessLeadImportJob::dispatch($importJob->id);
        }

        return $importJob->fresh();
    }

    public function processImportJob(ImportJob $importJob): void
    {
        $importJob->update(['status' => 'processing']);

        $fullPath = Storage::disk('local')->path($importJob->storage_key);
        $rows = $this->readSpreadsheetRows($fullPath);
        $headers = $rows[0] ?? [];
        $dataRows = array_slice($rows, 1);

        $mapping = $importJob->column_mapping ?? [];
        $nameCol = $mapping['name'] ?? 'name';
        $phoneCol = $mapping['phone'] ?? 'phone';
        $emailCol = $mapping['email'] ?? 'email';
        $companyCol = $mapping['company'] ?? 'company';
        $valueCol = $mapping['estimated_value'] ?? 'estimated_value';
        $priorityCol = $mapping['priority'] ?? 'priority';

        $created = 0;
        $duplicates = 0;
        $failed = 0;
        $errorRows = [];

        foreach ($dataRows as $idx => $rawRow) {
            $assoc = $this->combineRow($headers, $rawRow);
            $name = trim((string) ($assoc[$nameCol] ?? $assoc['Name'] ?? ''));
            $rawPhone = (string) ($assoc[$phoneCol] ?? $assoc['Phone'] ?? $assoc['Mobile'] ?? '');
            $phone = PhoneNormalizer::normalize($rawPhone);

            if ($name === '' || ! PhoneNormalizer::isValid($phone)) {
                $failed++;
                $errorRows[] = [
                    'row' => $idx + 2,
                    'name' => CsvSanitizer::escapeCell($name),
                    'phone' => CsvSanitizer::escapeCell($rawPhone),
                    'reason' => 'Missing name or invalid phone number',
                ];
                continue;
            }

            // Do not silently overwrite existing customer records
            $existingCustomer = Customer::where('organization_id', $importJob->organization_id)
                ->where('phone', $phone)
                ->first();

            if ($existingCustomer) {
                $duplicates++;
                $errorRows[] = [
                    'row' => $idx + 2,
                    'name' => CsvSanitizer::escapeCell($name),
                    'phone' => CsvSanitizer::escapeCell($phone),
                    'reason' => 'Duplicate customer phone detected (existing record preserved)',
                ];
                continue;
            }

            DB::transaction(function () use ($importJob, $assoc, $name, $phone, $emailCol, $companyCol, $valueCol, $priorityCol) {
                $customer = Customer::create([
                    'organization_id' => $importJob->organization_id,
                    'branch_id' => $importJob->branch_id,
                    'assigned_user_id' => $importJob->user_id,
                    'name' => $name,
                    'phone' => $phone,
                    'email' => $assoc[$emailCol] ?? $assoc['Email'] ?? null,
                    'company' => $assoc[$companyCol] ?? $assoc['Company'] ?? null,
                    'source' => 'CSV Import',
                    'status' => 'active',
                    'consent_status' => 'granted',
                ]);

                $lead = Lead::create([
                    'organization_id' => $importJob->organization_id,
                    'branch_id' => $importJob->branch_id,
                    'customer_id' => $customer->id,
                    'assigned_user_id' => $importJob->user_id,
                    'title' => ($customer->company ? "{$customer->company} — " : '') . $customer->name,
                    'source' => 'CSV Import',
                    'status' => LeadStatus::New->value,
                    'priority' => in_array(strtolower((string) ($assoc[$priorityCol] ?? 'medium')), ['low', 'medium', 'high', 'urgent'], true)
                        ? strtolower((string) ($assoc[$priorityCol] ?? 'medium'))
                        : 'medium',
                    'estimated_value' => (float) ($assoc[$valueCol] ?? $assoc['Value'] ?? 25000),
                    'currency' => 'INR',
                ]);

                LeadActivity::create([
                    'lead_id' => $lead->id,
                    'user_id' => $importJob->user_id,
                    'activity_type' => 'imported',
                    'description' => "Imported via {$importJob->filename}",
                ]);
            });

            $created++;
        }

        $errorKey = null;
        if (count($errorRows) > 0) {
            $errorKey = "imports/errors-import-{$importJob->id}.csv";
            $csvLines = ["row,name,phone,reason"];
            foreach ($errorRows as $err) {
                $csvLines[] = sprintf(
                    '"%s","%s","%s","%s"',
                    $err['row'],
                    str_replace('"', '""', $err['name']),
                    str_replace('"', '""', $err['phone']),
                    str_replace('"', '""', $err['reason']),
                );
            }
            Storage::disk('local')->put($errorKey, implode("\n", $csvLines));
        }

        $importJob->update([
            'status' => 'completed',
            'processed_rows' => count($dataRows),
            'created_rows' => $created,
            'duplicate_rows' => $duplicates,
            'failed_rows' => $failed,
            'error_report_key' => $errorKey,
            'summary' => [
                'created' => $created,
                'duplicates' => $duplicates,
                'failed' => $failed,
            ],
        ]);
    }

    private function readSpreadsheetRows(string $path): array
    {
        $spreadsheet = IOFactory::load($path);
        $sheet = $spreadsheet->getActiveSheet();

        return array_values(array_filter(
            $sheet->toArray(null, true, true, false),
            fn (array $row) => count(array_filter($row, fn ($v) => $v !== null && trim((string) $v) !== '')) > 0
        ));
    }

    private function combineRow(array $headers, array $row): array
    {
        $assoc = [];
        foreach ($headers as $idx => $header) {
            $key = trim((string) $header);
            if ($key !== '') {
                $assoc[$key] = $row[$idx] ?? null;
            }
        }
        return $assoc;
    }
}
