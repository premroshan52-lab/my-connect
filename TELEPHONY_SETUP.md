# MY CONNECT — Cloud Telephony Setup Guide

MY CONNECT enforces a **centralized telephony architecture**:
- **1** central telephony provider account per organization (`Exotel` or `Plivo` in production; `mock` only in development)
- **2** central virtual number slots:
  - **Slot #1:** Incoming virtual number
  - **Slot #2:** Outgoing virtual number
- **Unique extensions** auto-assigned per employee across all branches

---

## 1. Prerequisites

1. An active **Exotel** or **Plivo** account.
2. Two provisioned virtual numbers (1 incoming, 1 outgoing).
3. A public HTTPS domain pointing to your Laravel backend for provider webhooks.

---

## 2. Configure via Super Admin UI

1. Sign in as **Super Admin**.
2. Open **Settings & permissions** → **Central telephony provider**.
3. Select **Exotel Cloud Telephony** or **Plivo Voice**.
4. Enter your encrypted write-only credentials:
   - **Exotel:** `API Key`, `API Token`, `Account SID`, `Subdomain` (e.g. `api.exotel.com`)
   - **Plivo:** `Auth ID`, `Auth Token`
5. Enter your **Incoming virtual number** (Slot #1) and **Outgoing virtual number** (Slot #2).
6. Set **Recording retention (days)** (default `90`).
7. Click **Save telephony settings**, then click **Connection diagnostics** (`POST /api/v1/telephony/verify`) to verify live API reachability and measured latency.

---

## 3. Configure Provider Webhooks

Point your provider's call status and recording callbacks to:

- **Exotel:** `https://your-api-domain.com/api/webhooks/exotel`
- **Plivo:** `https://your-api-domain.com/api/webhooks/plivo`

All webhook events are verified for authenticity, deduplicated via `webhook_events`, and processed idempotently.

---

## 4. Environment Enforcement

In production (`APP_ENV=production`), `TELEPHONY_PROVIDER=mock` is rejected by the backend (`HTTP 422`).  
If no provider credentials are configured, the UI displays **`Calling service is not configured.`** and blocks outbound dialing until a Super Admin completes setup.
