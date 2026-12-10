# API Reference & Future Mobile Contract

Interactive Swagger UI is served at `http://localhost:8000/api/documentation`.

## Response Envelope
- **Success:** `{ "success": true, "message": "...", "data": ... }`
- **Error:** `{ "success": false, "message": "...", "errors": ... }`

## Authentication Modes
1. **React SPA:** `GET /sanctum/csrf-cookie` -> `POST /api/v1/auth/login` (HttpOnly session cookie, CSRF validated).
2. **Future Flutter Mobile App:** `POST /api/v1/auth/mobile/login` returns a device-scoped revocable Sanctum Bearer token; `POST /api/v1/devices/token` registers FCM device tokens; `POST /api/v1/auth/mobile/logout` revokes the token.

## Rate Limits
- `login`: 10/min per email+IP
- `password-reset`: 5/min per IP
- `api`: 180/min per user
- `calls-initiate`: 30/min per user
- `leads-import`: 10/min per user
- `reports-export`: 15/min per user
- `recordings`: 45/min per user
