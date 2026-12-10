# MY CONNECT — Production Deployment Guide

---

## 1. Production Infrastructure Overview

Production containers are defined in `backend/docker-compose.prod.yml` and exclude development-only services (`phpmyadmin` is omitted, and MySQL/Redis ports are **not** bound to the host public interface).

Services included:
- `nginx` (HTTPS reverse proxy / Laravel public entrypoint)
- `app` (PHP-FPM Laravel 12 API)
- `mysql` (MySQL 8.0 with InnoDB & `utf8mb4`)
- `redis` (Redis for sessions, cache, queues, rate limits, and presence TTL)
- `reverb` (Laravel Reverb WebSocket server)
- `queue` (Laravel queue worker / Horizon)
- `scheduler` (Laravel Scheduler for follow-up reminders & `presence:expire-stale`)

---

## 2. Environment Setup

1. Copy `backend/.env.production.example` to `backend/.env` and populate secure secrets:
   - `APP_ENV=production`
   - `APP_DEBUG=false`
   - `APP_KEY` (generate via `php artisan key:generate`)
   - `SESSION_SECURE_COOKIE=true`
   - `SANCTUM_STATEFUL_DOMAINS=app.yourdomain.com`
   - `TELEPHONY_PROVIDER=exotel` (or `plivo`)
   - `FILESYSTEM_DISK=s3` and `RECORDING_DISK=s3` with private bucket credentials
   - `ALLOW_DEMO_SEEDING=false`
2. Build the frontend for production without demo mode:
   ```bash
   cd frontend
   VITE_API_URL=https://api.yourdomain.com/api/v1 npm run build
   ```

---

## 3. Initial Production Launch

```bash
cd backend
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec -T app php artisan migrate --force
docker compose -f docker-compose.prod.yml exec -T app php artisan config:cache
docker compose -f docker-compose.prod.yml exec -T app php artisan route:cache
```

### Provision Initial Super Admin (Zero-Data Onboarding)

```bash
docker compose -f docker-compose.prod.yml exec -T app php artisan myconnect:provision-admin \
  --org="Your Company Name" \
  --currency=INR \
  --timezone=Asia/Kolkata \
  --branch="Headquarters" \
  --name="Admin Name" \
  --email="admin@yourdomain.com"
```

---

## 4. Health Check & Backups

- **Health endpoint:** `GET /api/v1/health` verifies live MySQL and Redis connectivity (`200` when healthy, `503` when degraded).
- **Database backups:** Schedule automated `mysqldump` snapshots of `myconnect_db` from the private `mysql` container to encrypted off-host storage.
- **Recordings:** Stored on private `s3` disk; never expose public bucket ACLs.
