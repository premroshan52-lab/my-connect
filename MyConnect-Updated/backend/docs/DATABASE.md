# Database Architecture (`myconnect_db`)

Primary engine: **MySQL 8.0** (`InnoDB`, `utf8mb4_unicode_ci`, UTC timestamps).

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ BRANCHES : has
    ORGANIZATIONS ||--|| TELEPHONY_ACCOUNTS : owns_central
    TELEPHONY_ACCOUNTS ||--|{ VIRTUAL_NUMBERS : exposes_two
    BRANCHES ||--o{ DEPARTMENTS : contains
    BRANCHES ||--o{ USERS : assigns
    BRANCHES ||--o{ TEAMS : hosts
    USERS ||--|| EXTENSIONS : owns_unique
    USERS ||--|| USER_PREFERENCES : saves
    CUSTOMERS ||--o{ LEADS : has
    LEADS ||--o{ LEAD_ACTIVITIES : logs
    CALLS ||--o| CALL_DISPOSITIONS : records_one
    CALLS ||--o| CALL_RECORDINGS : stores_private
    CUSTOMERS ||--o{ FOLLOW_UPS : schedules
```

## Key Integrity Constraints
- `extensions`: `UNIQUE(organization_id, extension_number)` and `UNIQUE(user_id)` generated inside a `DB::transaction` with `lockForUpdate()`.
- `telephony_accounts`: `UNIQUE(organization_id)` enforces one central provider account per organization.
- `virtual_numbers`: `UNIQUE(organization_id, purpose)` enforces strictly 1 `incoming` and 1 `outgoing` virtual number.
- `call_dispositions`: `UNIQUE(call_id)` enforces one final disposition per call.
- `webhook_events`: `UNIQUE(provider, external_event_id)` enforces idempotent webhook processing.
