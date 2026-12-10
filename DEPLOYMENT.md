# MY CONNECT — Production Cloud Deployment Guide

**Architecture:**
- **Frontend:** React + Vite SPA on **Vercel** (`frontend/vercel.json`)
- **Backend API:** Laravel 12 Docker (Nginx + PHP-FPM 8.3) on **Render** (`backend/Dockerfile.render`)
- **Database:** Persistent **MySQL 8.0** (managed MySQL provider such as Aiven, AWS RDS, or DigitalOcean Managed MySQL)
- **Cache / Sessions / Queue / Presence:** **Render Key Value** (Redis-compatible)
- **Real-Time WebSockets:** **Laravel Reverb** on **Render**
- **Background Jobs & Cron:** **Laravel Queue Worker** + **Laravel Scheduler** on **Render**
- **Cloud Telephony:** **Exotel** (REST API + HTTPS webhooks)
- **Private Storage:** **S3-compatible private bucket** (AWS S3 / Cloudflare R2 / DigitalOcean Spaces) for call recordings & report exports

---

## 1. GitHub Setup

1. Verify no `.env` files or secrets are tracked:
   ```powershell
   git status
   ```
   `.gitignore` excludes `.env`, `.env.*` (except `*.example`), `vendor/`, `node_modules/`, `*.sql`, `*.pem`, `*.key`, and `backend/storage/app/private/*`.
2. Push your repository to GitHub (`main` branch).

---

## 2. MySQL 8.0 Database Configuration

Render natively hosts PostgreSQL and Key Value (Redis), not MySQL 8.0. Provision a persistent **MySQL 8.0** instance (e.g., Aiven for MySQL, AWS RDS MySQL 8, or DigitalOcean Managed MySQL) with:
- Database name: `myconnect_db`
- Engine/Charset: `InnoDB` / `utf8mb4`
- TLS/SSL required
- Public access restricted to Render outbound IPs (or private VPC peering if on the same cloud)

Record your `DB_HOST`, `DB_PORT` (`3306`), `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD`.

---

## 3. Redis (Render Key Value) Configuration

Included automatically in `render.yaml` as `myconnect-redis` (`maxmemoryPolicy: noeviction`, `ipAllowList: []` so only Render internal services connect).

---

## 4. Render Deployment Settings (`render.yaml`)

1. In the **Render Dashboard** → **New +** → **Blueprint**, connect your GitHub repository.
2. Render reads `render.yaml` and creates:
   - `myconnect-api` (Web Service)
   - `myconnect-reverb` (Web Service)
   - `myconnect-queue` (Background Worker)
   - `myconnect-scheduler` (Background Worker)
   - `myconnect-redis` (Key Value)
3. Docker settings (automatically configured by `render.yaml`):
   - **Dockerfile Location:** `backend/Dockerfile.render`
   - **Docker Build Context:** `backend`
   - **HTTP Binding:** `0.0.0.0:$PORT` via Nginx + PHP-FPM (`backend/docker/render/start.sh`)
   - **Health Check Path:** `/api/v1/health`

---

## 5. Required Render Environment Variables

Set these secrets in Render (or via an Environment Group shared across `myconnect-api`, `myconnect-reverb`, `myconnect-queue`, and `myconnect-scheduler`):

| Variable | Value / Example | Notes |
| :--- | :--- | :--- |
| `APP_KEY` | `base64:...` | Generate locally: `php artisan key:generate --show` |
| `APP_URL` | `https://myconnect-api.onrender.com` | Or `https://api.yourdomain.com` |
| `FRONTEND_URL` | `https://your-app.vercel.app` | Or `https://app.yourdomain.com` |
| `DB_HOST` / `DB_PORT` / `DB_DATABASE` / `DB_USERNAME` / `DB_PASSWORD` | Your MySQL 8 credentials | Required on all 4 Laravel services |
| `SESSION_SECURE_COOKIE` | `true` | Always `true` in HTTPS production |
| `SESSION_DOMAIN` | *(leave unset for Vercel proxy, or `.yourdomain.com` for custom subdomains)* | See Section 8 |
| `SANCTUM_STATEFUL_DOMAINS` | `your-app.vercel.app,app.yourdomain.com` | No `https://` prefix |
| `CORS_ALLOWED_ORIGINS` | `https://your-app.vercel.app,https://app.yourdomain.com` | Full origin URLs |
| `REVERB_APP_KEY` / `REVERB_APP_SECRET` | Strong random strings | Shared by `api`, `reverb`, `queue`, `scheduler` |
| `REVERB_HOST` | `myconnect-reverb.onrender.com` | Public hostname of `myconnect-reverb` |
| `TELEPHONY_PROVIDER` | `exotel` | `mock` is blocked when `APP_ENV=production` |
| `TELEPHONY_SIMULATED_MODE` | `false` | Must be `false` |
| `EXOTEL_ACCOUNT_SID` | Your Exotel Account SID | From Exotel Dashboard → API Settings |
| `EXOTEL_API_KEY` | Your Exotel API Key | Never exposed to frontend |
| `EXOTEL_API_TOKEN` | Your Exotel API Token | Never exposed to frontend |
| `EXOTEL_SUBDOMAIN` | `api.exotel.com` (or `api.in.exotel.com` for Mumbai cluster) | Match your Exotel account region |
| `EXOTEL_WEBHOOK_SECRET` | Strong random secret string | Used to verify `X-Exotel-Signature` / `?token=` |
| `FILESYSTEM_DISK` / `RECORDING_DISK` | `s3` | Private S3-compatible storage |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_DEFAULT_REGION` / `AWS_BUCKET` | Private bucket credentials | Never enable public ACLs |
| `ALLOW_DEMO_SEEDING` | `false` | Never enable demo accounts in production |

---

## 6. Database Migration & Initial Super Admin

Open the **Render Shell** on `myconnect-api` after the first deploy succeeds:

```bash
php artisan migrate --force
php artisan myconnect:provision-admin \
  --org="OK BOZ" \
  --currency=INR \
  --timezone=Asia/Kolkata \
  --branch="Headquarters" \
  --name="Super Admin" \
  --email="admin@yourdomain.com"
```

Do **not** run demo seeders (`db:seed`) in production.

---

## 7. Vercel Deployment Settings

1. In **Vercel Dashboard** → **Add New Project**, import your GitHub repo.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Update `frontend/vercel.json` if your Render API URL differs from `https://myconnect-api.onrender.com`.
4. Add **Vercel Environment Variables** (Production):
   - `VITE_API_URL=/api/v1` *(uses same-origin proxy in `vercel.json`)*
   - `VITE_REVERB_APP_KEY=<same REVERB_APP_KEY as Render>`
   - `VITE_REVERB_HOST=myconnect-reverb.onrender.com`
   - `VITE_REVERB_PORT=443`
   - `VITE_REVERB_SCHEME=https`
   - `VITE_ENABLE_DEMO_MODE=false`

---

## 8. Authentication & Custom Domain Architecture

- **Default (Same-Origin Proxy via `vercel.json`):** Vercel proxies `/api/*`, `/sanctum/*`, and `/broadcasting/*` to Render. The browser sends Sanctum HttpOnly cookies and `XSRF-TOKEN` to the Vercel domain (`same-origin`), avoiding third-party cookie blocking without weakening security.
- **Custom Subdomains (Optional):** If you host `app.yourdomain.com` on Vercel and `api.yourdomain.com` on Render, set `SESSION_DOMAIN=.yourdomain.com`, `SANCTUM_STATEFUL_DOMAINS=app.yourdomain.com`, `CORS_ALLOWED_ORIGINS=https://app.yourdomain.com`, and `VITE_API_URL=https://api.yourdomain.com/api/v1`.

---

## 9. Exotel Cloud Telephony & Webhook Configuration

1. Sign in as **Super Admin** → **Settings & permissions** → **Central telephony provider**.
2. Select **Exotel Cloud Telephony**, enter your **Incoming virtual number** (Slot #1) and **Outgoing virtual number** (Slot #2), and save.
3. Click **Connection diagnostics** (`POST /api/v1/telephony/verify`) to verify Exotel API connectivity.
4. In the **Exotel Dashboard**:
   - Set your **StatusCallback / Passthru Applet Webhook URL** to:
     `https://myconnect-api.onrender.com/api/webhooks/exotel?token=YOUR_EXOTEL_WEBHOOK_SECRET`
   - Do **not** use `ngrok` in production.

---

## 10. Reverb WebSocket, Queue & Scheduler

- **Reverb:** Runs persistently on `myconnect-reverb` (`SERVICE_ROLE=reverb`) over TLS (`wss://myconnect-reverb.onrender.com:443`).
- **Queue Worker:** Runs `php artisan queue:work redis` on `myconnect-queue` for Excel/CSV imports, report exports, and notifications.
- **Scheduler:** Runs `php artisan schedule:work` on `myconnect-scheduler` for follow-up reminders and `presence:expire-stale`.

---

## 11. Production Verification Steps

1. `curl https://myconnect-api.onrender.com/api/v1/health` → expect `200 OK` with `"mysql":"connected"` and `"redis":"connected"`.
2. Open your Vercel URL → verify empty **Welcome back** login page (no demo buttons).
3. Sign in with your provisioned Super Admin account → verify session persists across page refresh.
4. Check browser DevTools → Network/WS for `wss://myconnect-reverb.onrender.com` connection.
5. Run **Connection diagnostics** in **Settings & permissions**.

---

## 12. Free-Tier Limitations & Paid Infrastructure Requirements

| Component | Free-Tier Limitation | Production Requirement |
| :--- | :--- | :--- |
| **Render Free Web Services** | Spin down after 15 min of inactivity (~30–60s cold start breaks webhooks & WebSockets) and **do not support** persistent background workers (`queue`, `scheduler`). | **Render Starter (\$7/mo per service)** for `api`, `reverb`, `queue`, and `scheduler` (no spin-down + worker support). |
| **Render Key Value (Redis)** | Free tier has 25 MB RAM and no persistence. | **Render Starter Key Value (\$10/mo)** for reliable queues, sessions, and presence TTL. |
| **MySQL 8.0** | Not natively hosted on Render. | Managed MySQL 8.0 with automated backups & TLS (e.g., Aiven / DigitalOcean / AWS RDS). |
| **Exotel Trial (500 credits)** | Trial accounts restrict outbound calls to **verified/whitelisted numbers** until KYC & ExoPhone activation are completed. | Complete Exotel KYC and assign 2 ExoPhones (1 incoming, 1 outgoing) for unrestricted calling. |
| **S3 Recording Storage** | Local container disk on Render is ephemeral (wiped on redeploy). | Private AWS S3 / Cloudflare R2 / DigitalOcean Spaces bucket (`FILESYSTEM_DISK=s3`). |

---

## 13. Troubleshooting

- **HTTP 419 CSRF Token Mismatch:** Ensure `VITE_API_URL=/api/v1` (with `vercel.json` proxy) OR `SESSION_DOMAIN=.yourdomain.com` + `SANCTUM_STATEFUL_DOMAINS` match your exact frontend host.
- **WebSocket not connecting:** Verify `VITE_REVERB_APP_KEY` matches `REVERB_APP_KEY` on both `myconnect-api` and `myconnect-reverb`, and `VITE_REVERB_SCHEME=https` with `VITE_REVERB_PORT=443`.
- **Exotel webhook 403:** Confirm `EXOTEL_WEBHOOK_SECRET` matches either `X-Exotel-Signature` HMAC or the `?token=` query parameter on the Exotel callback URL.
