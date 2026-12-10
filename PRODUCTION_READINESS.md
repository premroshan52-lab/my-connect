# MY CONNECT — Production Readiness Report

**Product:** MY CONNECT — Enterprise Telecalling ERP & CRM  
**Organization:** OK BOZ (CS-03)  
**Design System:** Aura Design System (`Inter`, Light / Midnight / Zen themes)

---

## 1. Feature Classification Matrix

### Production-Ready and Verified
- **Sanctum Cookie & Mobile Token Authentication:** HttpOnly session cookies, CSRF protection, login rate limiting, account deactivation enforcement, and revocable mobile bearer tokens (`POST /api/v1/auth/login`, `/logout`, `/me`, `/mobile/login`).
- **Role-Based Access Control (RBAC) & Branch Isolation:** Enforced server-side via Spatie Laravel Permission, Policies, and Gates across `Super Admin`, `Branch Admin`, `Team Leader`, and `Employee`. Cross-branch IDOR attempts return `HTTP 403`.
- **Recording Access Security:** Employees are strictly blocked (`HTTP 403`) from all recording endpoints (`/api/v1/recordings*`). Administrators receive short-lived authorized playback/download URLs scoped to their organization/branch, with audit logging.
- **Organization, Branch, Department, Team & Extension Management:** Transaction-safe unique extension generation per organization, `php artisan myconnect:provision-admin` CLI for zero-data initial onboarding, and random `Str::password(14)` generation when provisioning employees without an explicit password.
- **CRM, Pipeline, Excel/CSV Import & Follow-Ups:** Customer CRUD, notes, timeline, lead pipeline transitions, bulk assignment, Redis-queued XLSX/CSV import preview & confirmation with duplicate detection, and UTC follow-up scheduling.
- **Real Database Analytics & Regional Currency:** Overview, call trends, conversion funnel, branch performance, and recent activity calculated directly from MySQL records (`DashboardAnalyticsService`), with real previous-period delta calculation (`null` when 0 prior-period records exist) and `Intl.NumberFormat` currency formatting (`₹` for `INR`).
- **Real-Time Employee Presence:** Redis TTL presence (`90s` expiry) with 45-second authenticated client heartbeats (`POST /api/v1/user/presence/heartbeat`) and scheduled stale-presence cleanup (`presence:expire-stale`).
- **Production Login & Enterprise UI Polish:** Split-screen login free of hardcoded demo credentials, `Instant Role Preview` hidden unless explicitly enabled in `DEV` (`VITE_ENABLE_DEMO_MODE=true`), unified `Inter` typography, `tabular-nums` alignment, collision-free `ConnectionAura` branch/extension nodes, and `Phone` softphone widget with bottom spacing (`pb-28 md:pb-24`).

### Implemented but Awaiting Configuration
- **Cloud Telephony Calling (Exotel / Plivo):** Provider adapters (`ExotelTelephonyProvider`, `PlivoTelephonyProvider`), encrypted credential storage, 2-slot virtual number enforcement (1 incoming + 1 outgoing), webhook signature/idempotency handling (`POST /api/webhooks/exotel`, `POST /api/webhooks/plivo`), and `POST /api/v1/telephony/verify` diagnostics are implemented. Requires valid Exotel or Plivo account credentials, virtual DID numbers, and public HTTPS webhook URLs to place/receive live PSTN calls.
- **Private S3-Compatible Recording Storage:** Configured via `FILESYSTEM_DISK=s3` / `RECORDING_DISK=s3` in `backend/.env.production.example`. Requires production S3 bucket credentials.
- **Firebase Cloud Messaging (FCM):** Device token storage and notification dispatch scaffolding are implemented; requires FCM server credentials for mobile push delivery.

### Development-Only
- **Mock Telephony Provider (`TELEPHONY_PROVIDER=mock`):** Simulates outgoing/incoming calls locally and is blocked from activation when `APP_ENV=production`.
- **Developer Demo Mode (`VITE_ENABLE_DEMO_MODE=true`):** Enables quick role preview on the login page in `vite` dev mode only. Must remain unset/false in production builds.
- **Demo Database Seeder (`ALLOW_DEMO_SEEDING`):** Seeds fictional branches, employees, leads, and simulated call records for local evaluation only.

### Incomplete / External Dependencies
- **Live PSTN Audio Verification:** Actual telephone audio via Exotel/Plivo has not been placed against a live carrier account in this local Docker environment due to absence of live carrier credentials.
- **Legal Policy Pages:** Footer links (`Privacy policy`, `Terms of service`, `Help and support`) display informational notices until linked to your organization's hosted legal/support URLs.
