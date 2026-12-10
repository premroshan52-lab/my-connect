<?php

namespace Database\Seeders;

use App\Enums\CallOutcome;
use App\Enums\CallStatus;
use App\Enums\LeadStatus;
use App\Enums\UserRole;
use App\Enums\VirtualNumberPurpose;
use App\Models\Branch;
use App\Models\Call;
use App\Models\CallDisposition;
use App\Models\CallRecording;
use App\Models\CallRoutingRule;
use App\Models\Customer;
use App\Models\CustomerNote;
use App\Models\Department;
use App\Models\EmployeeStatus;
use App\Models\FollowUp;
use App\Models\Lead;
use App\Models\LeadActivity;
use App\Models\LeadAssignment;
use App\Models\Organization;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\TelephonyAccount;
use App\Models\User;
use App\Models\UserPreference;
use App\Models\VirtualNumber;
use App\Notifications\SystemAlertNotification;
use App\Services\Organization\ExtensionGeneratorService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class DemoWorkspaceSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production') && ! filter_var(env('ALLOW_DEMO_SEEDING', false), FILTER_VALIDATE_BOOL)) {
            $this->command?->warn('DemoWorkspaceSeeder skipped in production environment.');
            return;
        }

        $extService = app(ExtensionGeneratorService::class);
        $demoPasswordHash = Hash::make('Demo@123');

        // 1. Organization (1)
        $org = Organization::create([
            'name' => 'MY CONNECT Demo Organization',
            'code' => 'MYCONN-DEMO',
            'email' => 'ops@myconnect.example',
            'phone' => '+91-422-555-0100',
            'address' => 'OK BOZ Enterprise Tower, Tidal Park Campus, Coimbatore',
            'timezone' => 'Asia/Kolkata',
            'currency' => 'INR',
            'status' => 'active',
        ]);

        // 2. Central Mock Telephony Account (1) + Exactly 2 Central Virtual Number Slots
        $telephonyAccount = TelephonyAccount::create([
            'organization_id' => $org->id,
            'provider' => 'mock',
            'account_reference' => 'MC-MOCK-CORE-01',
            'encrypted_credentials' => [
                'mode' => 'mock',
                'codec' => 'Opus 48kHz',
                'sip_domain' => 'sip-core.myconnect.internal',
                'recording_encryption' => 'AES-256-GCM',
            ],
            'status' => 'active',
            'last_health_check_at' => now(),
        ]);

        $incomingDid = VirtualNumber::create([
            'organization_id' => $org->id,
            'telephony_account_id' => $telephonyAccount->id,
            'phone_number' => '+91-80-5550-0100',
            'purpose' => VirtualNumberPurpose::Incoming->value,
            'status' => 'active',
        ]);

        $outgoingDid = VirtualNumber::create([
            'organization_id' => $org->id,
            'telephony_account_id' => $telephonyAccount->id,
            'phone_number' => '+91-80-5550-0200',
            'purpose' => VirtualNumberPurpose::Outgoing->value,
            'status' => 'active',
        ]);

        // Default routing rules
        foreach ([
            ['assigned_employee', 10],
            ['branch_queue', 20],
            ['team_queue', 30],
            ['round_robin', 40],
            ['available_agent', 50],
            ['default_fallback', 60],
        ] as [$type, $priority]) {
            CallRoutingRule::create([
                'organization_id' => $org->id,
                'branch_id' => null,
                'routing_type' => $type,
                'priority' => $priority,
                'configuration' => ['ring_timeout_sec' => 20],
                'status' => 'active',
            ]);
        }

        // 3. Branches (5): Coimbatore, Chennai, Bangalore, Hyderabad, Mumbai
        $branchDefs = [
            ['Coimbatore', 'CBE', 'Coimbatore, TN', 'TIDEL Park Phase II, Coimbatore', 'cbe@myconnect.example', '+91-422-555-0110'],
            ['Chennai', 'MAA', 'Chennai, TN', 'OMR Tech Corridor, Chennai', 'maa@myconnect.example', '+91-44-555-0120'],
            ['Bangalore', 'BLR', 'Bangalore, KA', 'Outer Ring Road Hub, Bengaluru', 'blr@myconnect.example', '+91-80-555-0130'],
            ['Hyderabad', 'HYD', 'Hyderabad, TS', 'HITEC City Tower B, Hyderabad', 'hyd@myconnect.example', '+91-40-555-0140'],
            ['Mumbai', 'BOM', 'Mumbai, MH', 'Bandra Kurla Complex, Mumbai', 'bom@myconnect.example', '+91-22-555-0150'],
        ];

        $branches = [];
        foreach ($branchDefs as [$name, $code, $loc, $addr, $email, $phone]) {
            $branches[] = Branch::create([
                'organization_id' => $org->id,
                'name' => $name,
                'code' => $code,
                'location' => $loc,
                'address' => $addr,
                'email' => $email,
                'phone' => $phone,
                'status' => 'active',
            ]);
        }

        // 4. Departments (8 across 5 branches)
        $deptConfigs = [
            [$branches[0], 'Enterprise Sales', 'Mid-market & enterprise inbound conversion'],
            [$branches[0], 'Customer Onboarding', 'Trial activations and renewal follow-ups'],
            [$branches[1], 'South Regional Desk', 'Tamil Nadu & Kerala corporate accounts'],
            [$branches[1], 'Retention & Expansion', 'Upgrade & multi-seat expansion team'],
            [$branches[2], 'Cloud & SaaS Advisory', 'High-velocity SaaS outbound & inbound'],
            [$branches[2], 'Partner Alliances', 'Reseller & partner-sourced leads'],
            [$branches[3], 'FinTech Operations', 'BFSI & FinTech qualification desk'],
            [$branches[4], 'West Enterprise Hub', 'Financial & logistics enterprise accounts'],
        ];

        $departments = [];
        foreach ($deptConfigs as [$branch, $dName, $dDesc]) {
            $departments[] = Department::create([
                'organization_id' => $org->id,
                'branch_id' => $branch->id,
                'name' => $dName,
                'description' => $dDesc,
                'status' => 'active',
            ]);
        }

        // 5. Employees (50 total, including the 4 required demo accounts)
        $demoUsersConfig = [
            [
                'name' => 'Elena Vance',
                'email' => 'superadmin@myconnect.example',
                'role' => UserRole::SuperAdmin->value,
                'branch' => $branches[0],
                'dept' => $departments[0],
                'code' => 'EMP-0001',
                'ext' => '100',
            ],
            [
                'name' => 'Marcus Chen',
                'email' => 'branchadmin@myconnect.example',
                'role' => UserRole::BranchAdmin->value,
                'branch' => $branches[0],
                'dept' => $departments[0],
                'code' => 'EMP-0002',
                'ext' => '101',
            ],
            [
                'name' => 'Priya Nair',
                'email' => 'teamleader@myconnect.example',
                'role' => UserRole::TeamLeader->value,
                'branch' => $branches[0],
                'dept' => $departments[0],
                'code' => 'EMP-0003',
                'ext' => '102',
            ],
            [
                'name' => 'Jordan Rivera',
                'email' => 'employee@myconnect.example',
                'role' => UserRole::Employee->value,
                'branch' => $branches[0],
                'dept' => $departments[0],
                'code' => 'EMP-0004',
                'ext' => '103',
            ],
        ];

        $users = [];
        $teamLeadersByBranch = [];
        $employeesByBranch = [];

        foreach ($demoUsersConfig as $cfg) {
            $user = User::create([
                'organization_id' => $org->id,
                'branch_id' => $cfg['branch']->id,
                'department_id' => $cfg['dept']->id,
                'employee_code' => $cfg['code'],
                'name' => $cfg['name'],
                'email' => $cfg['email'],
                'phone' => '+91-90000-00' . $cfg['ext'],
                'password' => $demoPasswordHash,
                'status' => 'active',
                'email_verified_at' => now(),
                'last_login_at' => now()->subMinutes(18),
            ]);
            $user->assignRole($cfg['role']);
            $extService->assignNextExtension($user, $cfg['ext']);
            EmployeeStatus::create([
                'user_id' => $user->id,
                'organization_id' => $org->id,
                'branch_id' => $cfg['branch']->id,
                'status' => 'online',
            ]);
            UserPreference::create([
                'user_id' => $user->id,
                'theme' => 'aura-light',
                'accent' => 'iris',
                'density' => 'comfortable',
                'animation_intensity' => 'full',
                'timezone' => 'Asia/Kolkata',
            ]);
            $users[] = $user;
            if ($cfg['role'] === UserRole::TeamLeader->value) {
                $teamLeadersByBranch[$cfg['branch']->id][] = $user;
            }
            $employeesByBranch[$cfg['branch']->id][] = $user;
        }

        // Generate 46 additional employees across the 5 branches (total = 50)
        $firstNames = ['Aarav', 'Ananya', 'Rohan', 'Divya', 'Karthik', 'Meera', 'Vikram', 'Sneha', 'Siddharth', 'Neha', 'Arjun', 'Pooja', 'Nikhil', 'Kavya', 'Aditya', 'Ishita'];
        $lastNames = ['Sharma', 'Kulkarni', 'Iyer', 'Reddy', 'Menon', 'Patel', 'Verma', 'Rao', 'Nair', 'Gupta', 'Joshi', 'Bhat'];
        $statuses = ['online', 'online', 'online', 'on_call', 'away'];

        for ($i = 5; $i <= 50; $i++) {
            $branchIndex = ($i - 1) % count($branches);
            $branch = $branches[$branchIndex];
            $branchDepts = array_values(array_filter($departments, fn ($d) => $d->branch_id === $branch->id));
            $dept = $branchDepts[$i % count($branchDepts)];

            // Assign 4 more Branch Admins (one for branches 1..4), 11 more Team Leaders (total 12), rest Employees
            if ($i <= 8) {
                $role = UserRole::BranchAdmin->value;
                $branch = $branches[$i - 4];
                $branchDepts = array_values(array_filter($departments, fn ($d) => $d->branch_id === $branch->id));
                $dept = $branchDepts[0];
            } elseif ($i <= 19) {
                $role = UserRole::TeamLeader->value;
            } else {
                $role = UserRole::Employee->value;
            }

            $name = $firstNames[$i % count($firstNames)] . ' ' . $lastNames[($i * 3) % count($lastNames)];
            $email = sprintf('agent%02d@myconnect.example', $i);

            $user = User::create([
                'organization_id' => $org->id,
                'branch_id' => $branch->id,
                'department_id' => $dept->id,
                'employee_code' => sprintf('EMP-%04d', $i),
                'name' => $name,
                'email' => $email,
                'phone' => sprintf('+91-90000-%05d', 1000 + $i),
                'password' => $demoPasswordHash,
                'status' => 'active',
                'email_verified_at' => now(),
                'last_login_at' => now()->subMinutes($i * 7),
            ]);
            $user->assignRole($role);
            $extService->assignNextExtension($user);
            EmployeeStatus::create([
                'user_id' => $user->id,
                'organization_id' => $org->id,
                'branch_id' => $branch->id,
                'status' => $statuses[$i % count($statuses)],
            ]);
            UserPreference::create([
                'user_id' => $user->id,
                'theme' => 'aura-light',
                'accent' => 'iris',
                'density' => 'comfortable',
                'animation_intensity' => 'full',
                'timezone' => 'Asia/Kolkata',
            ]);
            $users[] = $user;
            if ($role === UserRole::TeamLeader->value) {
                $teamLeadersByBranch[$branch->id][] = $user;
            }
            $employeesByBranch[$branch->id][] = $user;
        }

        // 6. Teams (12 across 5 branches)
        $teamNames = [
            'Alpha Inbound Pod', 'Enterprise Velocity', 'Strategic Renewals',
            'Chennai Core Desk', 'South Growth Pod', 'Bangalore Cloud Desk',
            'APAC Scale Squad', 'Partner Acceleration', 'Hyderabad FinTech Pod',
            'Deccan Outbound', 'Mumbai Enterprise A', 'West Strategic Hub',
        ];
        $teams = [];
        for ($t = 0; $t < 12; $t++) {
            $branch = $branches[$t % count($branches)];
            $branchDepts = array_values(array_filter($departments, fn ($d) => $d->branch_id === $branch->id));
            $leaders = $teamLeadersByBranch[$branch->id] ?? $employeesByBranch[$branch->id];
            $leader = $leaders[$t % count($leaders)];

            $team = Team::create([
                'organization_id' => $org->id,
                'branch_id' => $branch->id,
                'department_id' => $branchDepts[0]->id,
                'leader_id' => $leader->id,
                'name' => $teamNames[$t],
                'description' => "High-performance telecalling pod at {$branch->name}",
                'target' => 35 + ($t * 5),
                'status' => 'active',
            ]);
            $teams[] = $team;

            // Attach leader + branch employees to team_members
            TeamMember::firstOrCreate(['team_id' => $team->id, 'user_id' => $leader->id]);
            foreach ($employeesByBranch[$branch->id] as $idx => $member) {
                if ($idx % 2 === $t % 2 || $member->email === 'employee@myconnect.example') {
                    TeamMember::firstOrCreate(['team_id' => $team->id, 'user_id' => $member->id]);
                }
            }
        }

        // 7. Customers (150 fictional customers)
        $companies = ['Northstar Logistics', 'Meridian BioLabs', 'Veridian Freight', 'Halcyon Cloud', 'Verve FinServe', 'Solstice Retail', 'Kinetix Robotics', 'Nordic Grid', 'Cinder Studio', 'Apex MedTech'];
        $sources = ['Inbound PBX', 'Web Form', 'CSV Import', 'Referral', 'Partner API'];
        $customers = [];

        for ($c = 1; $c <= 150; $c++) {
            $branch = $branches[($c - 1) % count($branches)];
            $branchUsers = $employeesByBranch[$branch->id];
            $assignee = $c <= 18 && $branch->id === $branches[0]->id
                ? User::where('email', 'employee@myconnect.example')->first()
                : $branchUsers[$c % count($branchUsers)];

            $custName = $firstNames[$c % count($firstNames)] . ' ' . $lastNames[($c * 5) % count($lastNames)];
            $company = $companies[$c % count($companies)] . ' ' . (($c % 4) + 1);

            $customer = Customer::create([
                'organization_id' => $org->id,
                'branch_id' => $branch->id,
                'assigned_user_id' => $assignee->id,
                'name' => $custName,
                'phone' => sprintf('+91-98000-%05d', 2000 + $c),
                'email' => sprintf('contact%03d@example-client.test', $c),
                'company' => $company,
                'source' => $sources[$c % count($sources)],
                'status' => 'active',
                'consent_status' => 'granted',
                'do_not_call' => $c % 30 === 0,
                'last_contacted_at' => now()->subHours($c % 96),
            ]);
            $customers[] = $customer;

            if ($c <= 40) {
                CustomerNote::create([
                    'customer_id' => $customer->id,
                    'user_id' => $assignee->id,
                    'note' => "Initial qualification completed for {$company}. Requested enterprise seat pricing.",
                ]);
            }
        }

        // 8. Leads (200 across all statuses)
        $leadStatuses = LeadStatus::values();
        $priorities = ['low', 'medium', 'high', 'urgent'];
        $leads = [];

        for ($l = 1; $l <= 200; $l++) {
            $customer = $customers[($l - 1) % count($customers)];
            $branchTeams = array_values(array_filter($teams, fn ($tm) => $tm->branch_id === $customer->branch_id));
            $team = $branchTeams[$l % count($branchTeams)];
            $status = $leadStatuses[$l % count($leadStatuses)];
            $isConverted = $status === LeadStatus::Converted->value;

            $lead = Lead::create([
                'organization_id' => $org->id,
                'branch_id' => $customer->branch_id,
                'customer_id' => $customer->id,
                'assigned_user_id' => $customer->assigned_user_id,
                'team_id' => $team->id,
                'title' => "{$customer->company} — Seat Expansion #" . $l,
                'source' => $customer->source,
                'status' => $status,
                'priority' => $priorities[$l % count($priorities)],
                'estimated_value' => 25000 + (($l * 3500) % 180000),
                'currency' => 'INR',
                'probability' => $isConverted ? 100 : (($l * 15) % 85) + 10,
                'next_follow_up_at' => $status === LeadStatus::FollowUp->value ? now()->addHours(($l % 48) + 2) : null,
                'converted_at' => $isConverted ? now()->subDays($l % 21) : null,
                'lost_reason' => $status === LeadStatus::Lost->value ? 'Budget cycle deferred to next quarter' : null,
            ]);
            $leads[] = $lead;

            LeadAssignment::create([
                'lead_id' => $lead->id,
                'assigned_by' => $users[1]->id,
                'previous_user_id' => null,
                'assigned_user_id' => $customer->assigned_user_id,
                'assigned_at' => now()->subDays(($l % 14) + 1),
                'reason' => 'Initial round-robin branch assignment',
            ]);

            LeadActivity::create([
                'lead_id' => $lead->id,
                'user_id' => $customer->assigned_user_id,
                'activity_type' => 'created',
                'description' => "Lead created in {$status} stage via {$lead->source}",
                'metadata' => ['priority' => $lead->priority],
            ]);
        }

        // Ensure synthetic recording file exists on local private disk for playback verification
        Storage::disk('local')->put(
            'recordings/demo-synthetic-audio.wav',
            $this->generateSilentWavBytes()
        );

        // 9. Simulated Calls (300) + Dispositions + Recordings
        $outcomes = CallOutcome::values();
        $calls = [];
        for ($k = 1; $k <= 300; $k++) {
            $lead = $leads[($k - 1) % count($leads)];
            $agent = User::with('extension')->find($lead->assigned_user_id) ?? $users[3];
            $direction = $k % 3 === 0 ? 'inbound' : 'outbound';
            $startedAt = now()->subHours(($k * 2) % 600);
            $isMissed = $k % 9 === 0;
            $duration = $isMissed ? 0 : 45 + (($k * 37) % 540);
            $status = $isMissed ? CallStatus::Missed->value : CallStatus::Completed->value;

            $call = Call::create([
                'organization_id' => $org->id,
                'branch_id' => $lead->branch_id,
                'user_id' => $agent->id,
                'customer_id' => $lead->customer_id,
                'lead_id' => $lead->id,
                'extension_id' => $agent->extension?->id,
                'virtual_number_id' => $direction === 'inbound' ? $incomingDid->id : $outgoingDid->id,
                'provider_call_id' => sprintf('MOCK-CALL-%05d', $k),
                'direction' => $direction,
                'from_number' => $direction === 'inbound' ? $lead->customer->phone : $outgoingDid->phone_number,
                'to_number' => $direction === 'inbound' ? $incomingDid->phone_number : $lead->customer->phone,
                'status' => $status,
                'started_at' => $startedAt,
                'answered_at' => $isMissed ? null : (clone $startedAt)->addSeconds(6),
                'ended_at' => (clone $startedAt)->addSeconds($duration + 6),
                'duration_seconds' => $duration,
                'recording_status' => $isMissed ? 'none' : 'available',
                'is_simulated' => true,
            ]);
            $calls[] = $call;

            if (! $isMissed) {
                CallRecording::create([
                    'call_id' => $call->id,
                    'organization_id' => $org->id,
                    'branch_id' => $call->branch_id,
                    'provider_recording_id' => sprintf('MOCK-REC-%05d', $k),
                    'storage_disk' => 'local',
                    'storage_key' => 'recordings/demo-synthetic-audio.wav',
                    'duration_seconds' => $duration,
                    'file_size' => 16044,
                    'status' => 'available',
                    'recorded_at' => $call->ended_at,
                ]);

                $outcome = $outcomes[$k % count($outcomes)];
                CallDisposition::create([
                    'call_id' => $call->id,
                    'user_id' => $agent->id,
                    'outcome' => $outcome,
                    'notes' => "Simulated call {$call->provider_call_id} completed with outcome {$outcome}.",
                    'lead_status' => $lead->status,
                    'follow_up_required' => in_array($outcome, [CallOutcome::FollowUpRequired->value, CallOutcome::CallbackRequested->value], true),
                    'follow_up_at' => $outcome === CallOutcome::FollowUpRequired->value ? now()->addHours(6) : null,
                ]);
            }
        }

        // 10. Follow-ups (50)
        for ($f = 1; $f <= 50; $f++) {
            $lead = $leads[($f - 1) * 3 % count($leads)];
            $fuStatus = $f <= 12 ? 'completed' : ($f <= 22 ? 'overdue' : 'pending');
            $scheduled = match ($fuStatus) {
                'completed' => now()->subDays(1),
                'overdue' => now()->subHours(($f % 10) + 1),
                default => now()->addHours(($f % 48) + 2),
            };

            FollowUp::create([
                'organization_id' => $org->id,
                'branch_id' => $lead->branch_id,
                'customer_id' => $lead->customer_id,
                'lead_id' => $lead->id,
                'call_id' => $calls[$f % count($calls)]->id,
                'assigned_user_id' => $lead->assigned_user_id,
                'title' => "Callback: {$lead->customer->name}",
                'notes' => "Review proposal & multi-branch seat requirements for {$lead->customer->company}.",
                'priority' => $priorities[$f % count($priorities)],
                'scheduled_at' => $scheduled,
                'status' => $fuStatus,
                'completed_at' => $fuStatus === 'completed' ? now()->subHours(5) : null,
            ]);
        }

        // 11. Notifications (25)
        for ($n = 1; $n <= 25; $n++) {
            $recipient = $users[$n % 6];
            $recipient->notify(new SystemAlertNotification(
                kind: $n % 3 === 0 ? 'lead_assigned' : ($n % 3 === 1 ? 'follow_up' : 'info'),
                title: $n % 3 === 0 ? 'Lead Assigned to Queue' : ($n % 3 === 1 ? 'Upcoming Callback SLA' : 'Branch Telemetry Sync'),
                message: "Automated workspace notification #{$n} for {$recipient->name}.",
                actionRoute: $n % 3 === 0 ? 'crm' : 'followups',
            ));
        }
    }

    private function generateSilentWavBytes(): string
    {
        $sampleRate = 8000;
        $durationSec = 2;
        $numSamples = $sampleRate * $durationSec;
        $dataSize = $numSamples;
        $header = pack(
            'A4VA4A4VvvVVvvA4V',
            'RIFF',
            36 + $dataSize,
            'WAVE',
            'fmt ',
            16,
            1,
            1,
            $sampleRate,
            $sampleRate,
            1,
            8,
            'data',
            $dataSize
        );

        return $header . str_repeat("\x80", $numSamples);
    }
}
