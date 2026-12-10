# Cloud Telephony & Webhooks

## Provider Architecture (`TelephonyManager`)
- `MockTelephonyProvider` (`TELEPHONY_PROVIDER=mock`): Full local simulation for outbound dialing, hold/resume, transfer, incoming ring simulation, and synthetic `.wav` recording generation. All mock calls are flagged `is_simulated = true`.
- `ExotelTelephonyProvider` (`TELEPHONY_PROVIDER=exotel`): Official Exotel `v1/Accounts/{sid}/Calls/connect.json` integration with `X-Exotel-Signature` HMAC-SHA256 webhook verification.
- `PlivoTelephonyProvider` (`TELEPHONY_PROVIDER=plivo`): Official Plivo `v1/Account/{auth_id}/Call/` integration with `X-Plivo-Signature-V3` HMAC-SHA256 verification.

## Real-Provider Distinction
- In `mock` mode, the softphone transitions calls directly via API actions.
- In `exotel`/`plivo` modes, provider webhooks (`/api/webhooks/exotel`, `/api/webhooks/plivo`) are authoritative for `connected` and `completed` states; arbitrary frontend completion calls are rejected (`CallRoutingService::transitionCall`).
- Production credentials are encrypted at rest via Laravel's `encrypted:array` cast and never serialized to the frontend.
