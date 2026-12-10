# MY CONNECT — Enterprise Telecalling ERP & CRM (CS-03 · OK BOZ)

**Tagline:** *One Network. Every Connection.*

MY CONNECT is a full-stack multi-branch Enterprise Telecalling ERP & CRM platform pairing the **React + TypeScript Aura Design System** frontend (`frontend/`) with a **Dockerized Laravel 12 + MySQL 8.0 + Redis + Laravel Reverb + Horizon** backend (`backend/`).

## Quick Start (Docker Compose)

```powershell
# 1. Start the complete backend stack (MySQL 8, Redis, PHP 8.3, Nginx, Reverb, Horizon, Scheduler, phpMyAdmin)
cd backend
docker compose up -d

# 2. Verify health (MySQL + Redis)
Invoke-RestMethod http://localhost:8000/api/v1/health

# 3. Run automated test suite (isolated myconnect_test MySQL database)
docker compose exec app php artisan test

# 4. Start the React Aura Frontend (port 5173)
cd ../frontend
npm install
npm run dev
```

## Service Ports

| Service | Host URL | Notes |
|---|---|---|
| React Frontend (Aura UI) | `http://localhost:5173` | Vite + Sanctum cookie auth (`VITE_API_URL`) |
| Laravel Backend (Nginx) | `http://localhost:8000` | REST API `/api/v1/*`, Swagger UI `/api/documentation` |
| Laravel Reverb WebSockets | `ws://localhost:8080` | Authenticated private Echo channels |
| MySQL 8.0 | `127.0.0.1:3307` (host) / `3306` (internal) | Mapped to `3307` on host to avoid conflict with host `mysqld` on `3306` |
| Redis 7.4 | `127.0.0.1:6379` | Cache, Sessions, Horizon Queues, Locks |
| phpMyAdmin | `http://localhost:8081` | Inspect `myconnect_db` and `myconnect_test` |

## Demo Accounts (Development Only — Password: `Demo@123`)

| Role | Email | Scope |
|---|---|---|
| Super Admin | `superadmin@myconnect.example` | Global org, central telephony & 2 virtual DID slots |
| Branch Admin | `branchadmin@myconnect.example` | Coimbatore branch isolation |
| Team Leader | `teamleader@myconnect.example` | Coimbatore team pod isolation |
| Employee | `employee@myconnect.example` | Personal queue & softphone (zero recording access) |
