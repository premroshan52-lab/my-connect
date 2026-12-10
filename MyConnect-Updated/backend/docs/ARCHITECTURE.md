# System Architecture — MY CONNECT

```mermaid
flowchart LR
    UI["React Aura Frontend (:5173)"] -->|"HTTPS / Sanctum Cookie + CSRF"| NGX["Nginx (:8000)"]
    MOB["Future Flutter App"] -->|"Bearer Sanctum Token"| NGX
    UI <-->|"Private WebSockets"| REV["Laravel Reverb (:8080)"]
    NGX --> APP["PHP 8.3 FPM / Laravel 12"]
    APP --> DB[("MySQL 8.0 myconnect_db")]
    APP <--> RED[("Redis 7.4 Cache / Session / Lock")]
    APP --> QUE["Laravel Horizon Worker"]
    SCH["Laravel Scheduler"] --> QUE
    QUE --> DB
    QUE --> REV
    APP -->|"TelephonyManager"| TEL["Mock / Exotel / Plivo"]
    TEL -->|"Signed Webhooks"| NGX
    APP --> STG["Private Local / S3 Storage"]
```

## Key Architectural Principles
1. **Thin Controllers, Domain Services:** Business rules live in `app/Services/{Auth,Organization,CRM,Telephony,Analytics,Audit}` with DB transactions around multi-record mutations.
2. **Centralized Telephony Topology:** Exactly 1 `TelephonyAccount` and strictly 2 `VirtualNumber` slots (`incoming` and `outgoing`) per organization, shared across all branches.
3. **WebSockets vs Telephony Audio:** Laravel Reverb handles real-time signaling, presence, CRM updates, and notifications over private channels—never raw telephone audio.
