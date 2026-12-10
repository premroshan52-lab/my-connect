<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $mysqlOk = false;
        $redisOk = false;

        try {
            DB::connection()->select('SELECT 1');
            $mysqlOk = true;
        } catch (Throwable) {
            $mysqlOk = false;
        }

        try {
            $pong = Redis::connection()->ping();
            $redisOk = $pong === true || str_contains(strtoupper((string) $pong), 'PONG');
        } catch (Throwable) {
            $redisOk = false;
        }

        $healthy = $mysqlOk && $redisOk;

        $payload = [
            'status' => $healthy ? 'healthy' : 'degraded',
            'service' => 'MY CONNECT Enterprise API',
            'dependencies' => [
                'mysql' => $mysqlOk ? 'connected' : 'unavailable',
                'redis' => $redisOk ? 'connected' : 'unavailable',
            ],
            'timestamp' => now()->toIso8601String(),
        ];

        if (! $healthy) {
            return ApiResponse::error('Required dependencies unavailable', $payload, 503);
        }

        return ApiResponse::success($payload, 'All dependencies operational');
    }
}
