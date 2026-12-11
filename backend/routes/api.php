<?php

use App\Http\Controllers\Api\V1\AuditLogController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BranchController;
use App\Http\Controllers\Api\V1\CallController;
use App\Http\Controllers\Api\V1\CustomerController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DepartmentController;
use App\Http\Controllers\Api\V1\DeviceTokenController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\ExtensionController;
use App\Http\Controllers\Api\V1\FollowUpController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\LeadController;
use App\Http\Controllers\Api\V1\LeadImportController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\OrganizationController;
use App\Http\Controllers\Api\V1\PresenceController;
use App\Http\Controllers\Api\V1\RecordingController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\RolePermissionController;
use App\Http\Controllers\Api\V1\TeamController;
use App\Http\Controllers\Api\V1\TelephonySettingsController;
use App\Http\Controllers\Api\V1\UserPreferenceController;
use App\Http\Controllers\Api\V1\WebhookController;
use Illuminate\Support\Facades\Route;

// Telephony Provider Webhooks (authenticated by provider signature)
Route::prefix('webhooks')->group(function () {
    Route::match(['get', 'post'], '/exotel', [WebhookController::class, 'exotel'])->name('webhooks.exotel');
    Route::post('/plivo', [WebhookController::class, 'plivo'])->name('webhooks.plivo');
});

// Signed private export download route
Route::get('/v1/reports/exports/{export}/download', [ReportController::class, 'downloadExport'])
    ->name('reports.download');

Route::prefix('v1')->group(function () {
    // Health Check (MySQL + Redis)
    Route::get('/health', HealthController::class);

    // Public Authentication Endpoints
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/auth/mobile/login', [AuthController::class, 'mobileLogin'])->middleware('throttle:login');
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:password-reset');
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:password-reset');

    // Authenticated Enterprise Endpoints
    Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
        // Auth & Session
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/mobile/logout', [AuthController::class, 'mobileLogout']);
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::put('/auth/change-password', [AuthController::class, 'changePassword']);

        // User Preferences & Presence & Mobile Device Registration
        Route::get('/user/preferences', [UserPreferenceController::class, 'show']);
        Route::put('/user/preferences', [UserPreferenceController::class, 'update']);
        Route::put('/user/presence', [PresenceController::class, 'update']);
        Route::post('/user/presence/heartbeat', [PresenceController::class, 'heartbeat']);
        Route::post('/devices/token', [DeviceTokenController::class, 'store']);
        Route::delete('/devices/token/{token}', [DeviceTokenController::class, 'destroy']);

        // Notifications
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        // Organization Management
        Route::apiResource('/organizations', OrganizationController::class)->only(['index', 'show', 'update']);
        Route::apiResource('/branches', BranchController::class);
        Route::post('/branches/{branch}/toggle-status', [BranchController::class, 'toggleStatus']);
        Route::apiResource('/departments', DepartmentController::class)->only(['index', 'store', 'update']);
        Route::apiResource('/employees', EmployeeController::class);
        Route::post('/employees/{employee}/toggle-status', [EmployeeController::class, 'toggleStatus']);
        Route::apiResource('/teams', TeamController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('/extensions', ExtensionController::class)->only(['index', 'update']);
        Route::get('/roles', [RolePermissionController::class, 'roles']);
        Route::get('/permissions', [RolePermissionController::class, 'permissions']);
        Route::put('/roles/{roleName}/permissions', [RolePermissionController::class, 'syncRolePermissions']);
        Route::get('/audit-logs', [AuditLogController::class, 'index']);

        // CRM: Customers & Leads
        Route::apiResource('/customers', CustomerController::class);
        Route::get('/customers/{customer}/timeline', [CustomerController::class, 'timeline']);
        Route::post('/customers/{customer}/notes', [CustomerController::class, 'addNote']);

        Route::post('/leads/bulk-assign', [LeadController::class, 'bulkAssign']);
        Route::post('/leads/import/preview', [LeadImportController::class, 'preview'])->middleware('throttle:leads-import');
        Route::post('/leads/import/confirm', [LeadImportController::class, 'confirm'])->middleware('throttle:leads-import');
        Route::get('/imports/{importJob}', [LeadImportController::class, 'show']);
        Route::get('/imports/{importJob}/errors', [LeadImportController::class, 'errors']);

        Route::apiResource('/leads', LeadController::class);
        Route::post('/leads/{lead}/assign', [LeadController::class, 'assign']);
        Route::patch('/leads/{lead}/status', [LeadController::class, 'updateStatus']);

        // Follow-ups
        Route::apiResource('/follow-ups', FollowUpController::class);
        Route::post('/follow-ups/{followUp}/complete', [FollowUpController::class, 'complete']);
        Route::post('/follow-ups/{followUp}/reschedule', [FollowUpController::class, 'reschedule']);
        Route::post('/follow-ups/{followUp}/cancel', [FollowUpController::class, 'cancel']);

        // Telephony Settings (GET for display, PUT & POST verify Super Admin only)
        Route::get('/telephony/settings', [TelephonySettingsController::class, 'show']);
        Route::put('/telephony/settings', [TelephonySettingsController::class, 'update']);
        Route::post('/telephony/verify', [TelephonySettingsController::class, 'verify']);

        // Calls & Softphone Lifecycle
        Route::get('/calls', [CallController::class, 'index']);
        Route::get('/calls/live', [CallController::class, 'live']);
        Route::post('/calls/initiate', [CallController::class, 'initiate'])->middleware('throttle:calls-initiate');
        Route::post('/calls/simulate-incoming', [CallController::class, 'simulateIncoming'])->middleware('throttle:calls-initiate');
        Route::get('/calls/{call}', [CallController::class, 'show']);
        Route::post('/calls/{call}/answer', [CallController::class, 'answer']);
        Route::post('/calls/{call}/reject', [CallController::class, 'reject']);
        Route::post('/calls/{call}/hold', [CallController::class, 'hold']);
        Route::post('/calls/{call}/resume', [CallController::class, 'resume']);
        Route::post('/calls/{call}/transfer', [CallController::class, 'transfer']);
        Route::post('/calls/{call}/end', [CallController::class, 'end']);
        Route::post('/calls/{call}/disposition', [CallController::class, 'submitDisposition']);

        // Call Recordings (Policy strictly blocks Employees & Team Leaders with 403)
        Route::middleware('throttle:recordings')->group(function () {
            Route::get('/recordings', [RecordingController::class, 'index']);
            Route::get('/recordings/{recording}', [RecordingController::class, 'show']);
            Route::get('/recordings/{recording}/status', [RecordingController::class, 'status']);
            Route::get('/recordings/{recording}/playback', [RecordingController::class, 'playback']);
            Route::get('/recordings/{recording}/download', [RecordingController::class, 'download']);
            Route::get('/recordings/{recording}/stream', [RecordingController::class, 'stream'])
                ->name('recordings.stream');
            Route::delete('/recordings/{recording}', [RecordingController::class, 'destroy']);
        });

        // Dashboard Analytics
        Route::prefix('dashboard')->group(function () {
            Route::get('/overview', [DashboardController::class, 'overview']);
            Route::get('/call-trends', [DashboardController::class, 'callTrends']);
            Route::get('/conversion', [DashboardController::class, 'conversion']);
            Route::get('/branch-performance', [DashboardController::class, 'branchPerformance']);
            Route::get('/employee-performance', [DashboardController::class, 'employeePerformance']);
            Route::get('/live-connections', [DashboardController::class, 'liveConnections']);
            Route::get('/recent-activity', [DashboardController::class, 'recentActivity']);
            Route::get('/upcoming-follow-ups', [DashboardController::class, 'upcomingFollowUps']);
        });

        // Reports & Exports
        Route::prefix('reports')->group(function () {
            Route::get('/calls', [ReportController::class, 'calls']);
            Route::get('/employees', [ReportController::class, 'employees']);
            Route::get('/branches', [ReportController::class, 'branches']);
            Route::get('/teams', [ReportController::class, 'teams']);
            Route::get('/conversions', [ReportController::class, 'conversions']);
            Route::get('/follow-ups', [ReportController::class, 'followUps']);
            Route::post('/export', [ReportController::class, 'export'])->middleware('throttle:reports-export');
            Route::get('/exports/{export}', [ReportController::class, 'showExport']);
        });
    });
});
