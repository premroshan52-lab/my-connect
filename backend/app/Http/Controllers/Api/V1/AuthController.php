<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password');
        $remember = $request->boolean('remember');

        $user = User::where('email', $credentials['email'])->first();

        if ($user && $user->status !== 'active') {
            return ApiResponse::error('This account has been deactivated. Contact your administrator.', null, 403);
        }

        if (! Auth::attempt($credentials, $remember)) {
            return ApiResponse::error('Invalid email or password.', null, 401);
        }

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        /** @var User $authenticated */
        $authenticated = Auth::user();
        $authenticated->forceFill(['last_login_at' => now()])->save();
        $authenticated->load(['extension', 'presenceStatus', 'preference', 'teams', 'roles', 'permissions']);

        $this->audit->log($authenticated, 'auth.login', $authenticated, ['channel' => 'web'], $request);

        return ApiResponse::success([
            'user' => new UserResource($authenticated),
        ], 'Signed in to MY CONNECT');
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user) {
            $this->audit->log($user, 'auth.logout', $user, ['channel' => 'web'], $request);
        }

        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return ApiResponse::success(null, 'Signed out successfully');
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->load(['extension', 'presenceStatus', 'preference', 'teams', 'roles', 'permissions']);

        return ApiResponse::success([
            'user' => new UserResource($user),
        ], 'Authenticated session active');
    }

    public function mobileLogin(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->input('email'))->first();

        if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
            return ApiResponse::error('Invalid credentials.', null, 401);
        }

        if ($user->status !== 'active') {
            return ApiResponse::error('Account is deactivated.', null, 403);
        }

        $deviceName = $request->input('device_name', 'flutter-mobile');
        $token = $user->createToken($deviceName, ['mobile'])->plainTextToken;
        $user->forceFill(['last_login_at' => now()])->save();
        $user->load(['extension', 'presenceStatus', 'preference', 'teams', 'roles', 'permissions']);

        $this->audit->log($user, 'auth.mobile_login', $user, ['device' => $deviceName], $request);

        return ApiResponse::success([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user),
        ], 'Mobile session authenticated');
    }

    public function mobileLogout(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
            $this->audit->log($user, 'auth.mobile_logout', $user, [], $request);
        }

        return ApiResponse::success(null, 'Mobile token revoked');
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email']]);

        $user = User::where('email', $request->input('email'))->first();
        if ($user) {
            Password::broker()->createToken($user);
            $this->audit->log($user, 'auth.forgot_password_requested', $user, [], $request);
        }

        return ApiResponse::success(
            null,
            'If an account matches that email, password reset instructions have been queued.'
        );
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', 'min:8'],
        ]);

        $status = Password::broker()->reset(
            $data,
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return ApiResponse::error(__($status), null, 422);
        }

        return ApiResponse::success(null, 'Password has been reset successfully');
    }

    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! Hash::check((string) $request->input('current_password'), $user->password)) {
            return ApiResponse::error('Current password is incorrect.', [
                'current_password' => ['The provided current password does not match our records.'],
            ], 422);
        }

        $user->forceFill([
            'password' => Hash::make((string) $request->input('password')),
        ])->save();

        $this->audit->log($user, 'auth.password_changed', $user, [], $request);

        return ApiResponse::success(null, 'Password updated successfully');
    }
}
