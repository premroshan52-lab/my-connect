<?php

return [
    'default' => env('TELEPHONY_PROVIDER', 'mock'),
    'simulated_mode' => (bool) env('TELEPHONY_SIMULATED_MODE', true),
    'recording_enabled' => (bool) env('TELEPHONY_RECORDING_ENABLED', false),
    'recording_retention_days' => (int) env('RECORDING_RETENTION_DAYS', 90),
    'recording_disk' => env('RECORDING_DISK', 'local'),
    'webhook_base_url' => env('TELEPHONY_WEBHOOK_BASE_URL', env('APP_URL')),

    'exotel' => [
        'account_sid' => env('EXOTEL_ACCOUNT_SID'),
        'api_key' => env('EXOTEL_API_KEY'),
        'api_token' => env('EXOTEL_API_TOKEN'),
        'subdomain' => env('EXOTEL_SUBDOMAIN', 'api.exotel.com'),
        'webhook_secret' => env('EXOTEL_WEBHOOK_SECRET'),
        'incoming_number' => env('EXOTEL_INCOMING_NUMBER'),
        'outgoing_number' => env('EXOTEL_OUTGOING_NUMBER'),
    ],

    'plivo' => [
        'auth_id' => env('PLIVO_AUTH_ID'),
        'auth_token' => env('PLIVO_AUTH_TOKEN'),
        'app_id' => env('PLIVO_APP_ID'),
    ],
];
