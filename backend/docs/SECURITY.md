# Security, RBAC & Branch Isolation

1. **Spatie RBAC (`RolesAndPermissionsSeeder`):** `super_admin`, `branch_admin`, `team_leader`, `employee`.
2. **Defense-in-Depth Policies & `HasBranchScope`:**
   - All tenant queries scope to `actor->organization_id` and `actor->branch_id` (plus `team_id` / `assigned_user_id` for Team Leaders and Employees).
   - `organization_id`, `branch_id`, and `user_id` from client payloads are ignored or cross-checked against the authenticated actor's authorized scope.
3. **Employee Recording Lockout:** `CallRecordingPolicy` unconditionally returns `false` for employees (`HTTP 403`), `CallResource` strips recording metadata for employees, and `RecordingController::stream` serves private files only via 10-minute signed URLs (`URL::temporarySignedRoute`) with `AuditLog` tracking.
4. **Privilege Escalation Prevention:** `EmployeeOnboardingService` and `UserPolicy` reject any non-Super-Admin attempt to create or promote a `super_admin` or `branch_admin`.
5. **Spreadsheet Formula Injection Protection:** `CsvSanitizer::escapeCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` in all CSV/XLSX exports and failed-import reports.
