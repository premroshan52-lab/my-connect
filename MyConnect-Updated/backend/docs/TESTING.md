# Automated Testing (`myconnect_test`)

PHPUnit runs against a dedicated MySQL test database (`DB_DATABASE=myconnect_test` in `phpunit.xml`), keeping `myconnect_db` untouched.

```powershell
cd backend
docker compose exec app php artisan test
```

## Coverage Suites
- `AuthAndSecurityTest`: 401/403 enforcement, login/session restoration/logout, invalid password, deactivated account, privilege escalation prevention.
- `BranchIsolationAndRbacTest`: Cross-branch IDOR prevention on leads, Employee 403 recording lockout, branch-isolated recordings, Super Admin-only telephony & 2 virtual number DB constraint.
- `CrmAndImportTest`: Lead creation, assignment, status transitions, CSV preview/duplicate/formula-injection error report.
- `TelephonyAndDispositionTest`: Unique extension generation, mock call lifecycle, duplicate active call lock, atomic disposition + follow-up creation, duplicate disposition rejection, private Reverb channel authorization.
- `WebhookAndReportsTest`: Live MySQL + Redis health check, signed Exotel webhook & idempotent duplicate rejection, cross-branch report export isolation.
