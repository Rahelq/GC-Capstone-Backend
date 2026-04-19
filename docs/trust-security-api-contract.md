# Trust and Security API Contract

Last updated: 2026-04-19

This contract reflects current behavior of trust, NDA, sensitive access, audit, verification-tier, and enforcement endpoints.

## Base URL

- Local default: `http://localhost:5000`

## Verification Tier Policy

Verification tiers are used for requesters (`investor`, `mentor`):

- `basic_verified`
- `full_verified`

Only `full_verified` investors/mentors can create sensitive access requests.

Endpoint:

- `PUT /api/admin/verification-tier/:userId`
- Auth: admin
- Body:

```json
{
  "tier": "basic_verified"
}
```

## NDA Acceptance

Endpoint:

- `POST /api/trust/nda/accept`
- Auth: investor or mentor
- Body:

```json
{
  "startupUserId": 123,
  "ndaVersion": "v1.0",
  "documentScope": "sensitive_documents"
}
```

Rules:

- Startup user must exist, have role `startup`, and be `approved`.
- Duplicate acceptance for same `(user_id, startup_user_id, nda_version)` is upserted.

## Sensitive Access Requests

Create request:

- `POST /api/trust/access-requests`
- Auth: investor or mentor
- Body:

```json
{
  "startupUserId": 123,
  "documentType": "pitch_deck",
  "purpose": "Investment due diligence"
}
```

Allowed `documentType` values:

- `pitch_deck`
- `business_plan`
- `financial_summary`
- `demo_video`

Prerequisites:

- Requester must have `full_verified` tier
- NDA must already be accepted for the target startup

List own requests:

- `GET /api/trust/access-requests/me`

Startup incoming queue:

- `GET /api/trust/startup/access-requests`
- Auth: startup

Review request:

- `PUT /api/trust/startup/access-requests/:requestId`
- Auth: startup
- Body:

```json
{
  "decision": "approve",
  "reviewNote": "Approved after internal review"
}
```

Allowed decision values:

- `approve`
- `reject`

## Sensitive Access Event Logging

Endpoint:

- `POST /api/trust/access-events`
- Auth: investor or mentor
- Body:

```json
{
  "requestId": 456,
  "action": "view"
}
```

Allowed action values:

- `view`
- `download`

Rule:

- Event can be logged only when request status is `approved`.

## Admin Audit and Enforcement

Access audit logs:

- `GET /api/admin/audit/access`
- Auth: admin
- Optional query params: `startupUserId`, `actorUserId`, `action`, `limit`

Enforcement actions:

- `POST /api/admin/enforcement/warn/:userId`
- `PUT /api/admin/enforcement/block/:userId`
- `PUT /api/admin/enforcement/unblock/:userId`
- `POST /api/admin/enforcement/content-remove/:userId`
- `GET /api/admin/enforcement/actions`

Warn body:

```json
{
  "reason": "Unrelated promotional behavior",
  "channel": "both"
}
```

Block/unblock body:

```json
{
  "reason": "Repeated policy violations"
}
```

Content removal body:

```json
{
  "reason": "Policy violation",
  "contentType": "post",
  "contentId": "post_123"
}
```

## Security Notes

- Protected routes require bearer token.
- Blocked accounts are denied by auth middleware with `403`.
- Access and moderation actions are persisted for auditability.
