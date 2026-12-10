<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\UserPreference;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserPreferenceController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $pref = UserPreference::firstOrCreate(
            ['user_id' => $request->user()->id],
            [
                'theme' => 'aura-light',
                'accent' => 'iris',
                'density' => 'comfortable',
                'animation_intensity' => 'full',
                'timezone' => 'UTC',
            ]
        );

        return ApiResponse::success($this->format($pref));
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'theme' => ['sometimes', 'in:aura-light,aura-midnight,aura-zen'],
            'accent' => ['sometimes', 'in:iris,mint,amber,sage'],
            'density' => ['sometimes', 'in:comfortable,compact'],
            'animationIntensity' => ['sometimes', 'in:full,subtle,minimal'],
            'reducedMotion' => ['sometimes', 'boolean'],
            'useSystemTheme' => ['sometimes', 'boolean'],
            'sidebarExpanded' => ['sometimes', 'boolean'],
            'timezone' => ['sometimes', 'string', 'max:64'],
            'notificationPreferences' => ['sometimes', 'array'],
            'dashboardPreferences' => ['sometimes', 'array'],
        ]);

        $pref = UserPreference::updateOrCreate(
            ['user_id' => $request->user()->id],
            [
                'theme' => $validated['theme'] ?? 'aura-light',
                'accent' => $validated['accent'] ?? 'iris',
                'density' => $validated['density'] ?? 'comfortable',
                'animation_intensity' => $validated['animationIntensity'] ?? 'full',
                'reduced_motion' => $validated['reducedMotion'] ?? false,
                'use_system_theme' => $validated['useSystemTheme'] ?? false,
                'sidebar_expanded' => $validated['sidebarExpanded'] ?? false,
                'timezone' => $validated['timezone'] ?? 'UTC',
                'notification_preferences' => $validated['notificationPreferences'] ?? null,
                'dashboard_preferences' => $validated['dashboardPreferences'] ?? null,
            ]
        );

        return ApiResponse::success($this->format($pref), 'Preferences saved');
    }

    private function format(UserPreference $pref): array
    {
        return [
            'theme' => $pref->theme,
            'accent' => $pref->accent,
            'density' => $pref->density,
            'animationIntensity' => $pref->animation_intensity,
            'reducedMotion' => (bool) $pref->reduced_motion,
            'useSystemTheme' => (bool) $pref->use_system_theme,
            'sidebarExpanded' => (bool) $pref->sidebar_expanded,
            'timezone' => $pref->timezone,
            'notificationPreferences' => $pref->notification_preferences,
            'dashboardPreferences' => $pref->dashboard_preferences,
        ];
    }
}
