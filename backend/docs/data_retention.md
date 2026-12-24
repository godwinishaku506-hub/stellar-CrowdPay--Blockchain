# Data retention policy (#565)

This policy covers the tables that grow with traffic rather than with
business data. The retention windows below are the maximum time a row is
kept after it stops being useful. The cleanup job (#566) and the operator
runbooks apply them.

| Table | Row becomes eligible | Keep for | Why |
|---|---|---|---|
| `refresh_tokens` | `expires_at` passed, or `revoked_at` set | 30 days after expiry or revocation | Reuse detection (`20260926_refresh_token_family_reuse_detection.sql`) must still recognise a revoked family when an old token is replayed. 30 days covers the longest token lifetime plus investigation time. |
| `password_reset_tokens` / email verification tokens | expired or used | 7 days | These tokens are single-use secrets, and nothing needs them after expiry. |
| `idempotency_keys` | `created_at` | 24 hours | Clients retry within minutes. After a day, a replayed key is a new request. |
| `login_failures` | `last_failed_at` | 30 days | The lockout window is much shorter. 30 days keeps evidence of credential stuffing. |
| `auth_events` | `created_at` | 180 days | This is the security audit trail: logins, lockouts and token reuse. 180 days matches common incident-investigation windows. |
| `webhook_deliveries` / `campaign_webhook_deliveries` (delivered) | `delivered_at` | 30 days | Integrators debug recent deliveries. The payload is the campaign event, which is kept elsewhere. |
| `webhook_deliveries` (failed, dead-lettered) | `updated_at` | 90 days | Operators need time to replay dead letters (`webhookDeadLetter.js`). |
| `notifications` (read) | `created_at` | 180 days | User-visible history. Unread notifications are never deleted. |
| `api_key_usage_events` | `created_at` | 90 days | Usage reports cover at most a quarter. |

## Never deleted by retention

- `contributions`, `stellar_transactions`, `campaign_status_events`,
  withdrawal and dispute records, and `contribution_backfill_audit`. These
  are financial or audit records tied to on-chain history.
- Users' own content (campaigns and updates). That content follows
  account-deletion requests instead.

## Rules for the cleanup job

- Delete in batches (for example, 5,000 rows per statement) ordered by the
  eligibility column, so no single statement holds locks for long.
- Use the indexed timestamp column named above. Add an index first if it is
  missing (see #562).
- Log the count per table at `info` level. Never log the deleted rows,
  because token tables hold secrets (hashed or not).
- Windows are configurable by environment variable. The values above are the
  defaults, and a shorter value must not be used for `auth_events` without
  sign-off from security.
