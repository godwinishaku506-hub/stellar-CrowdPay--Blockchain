# Webhook delivery failure and replay runbook

This runbook covers outbound creator/developer webhooks and campaign webhooks.
For signature-verification examples, see
[Webhook integration](./webhooks-integration.md).

## Delivery and signature behavior

Each delivery is stored before its first HTTP request. CrowdPay POSTs JSON to
the configured HTTPS endpoint with:

- `X-CrowdPay-Event`: event name.
- `X-CrowdPay-Timestamp`: Unix epoch seconds for this attempt.
- `X-CrowdPay-Delivery-Id`: stable delivery ID, reused across retries.
- `X-CrowdPay-Signature`: `sha256=<hex HMAC-SHA256>`.

The HMAC input is the UTF-8 bytes of
`<timestamp>.<raw JSON request body>`, signed with the endpoint secret. The
timestamp changes on a retry, so recompute the signature each time. Receivers
should allow no more than five minutes of clock skew, verify the signature in
constant time, and deduplicate by delivery ID.

Any 2xx response marks the delivery `delivered`. A non-2xx response or request
failure is retried; requests time out after 9 seconds. User/developer webhook
deliveries get up to five total attempts, with exponential delays of 1, 2, 4,
and 8 seconds between attempts (capped at 30 seconds). Campaign webhook
deliveries get up to three total attempts, with 5- and 30-second delays.
The poller runs every five seconds, processes up to 25 due or abandoned
user/developer deliveries and up to 25 campaign deliveries per cycle, and
recovers a `delivering` lease after 25 seconds.

## Diagnose a delivery

For a user/developer webhook, query the delivery history as the endpoint owner:

```sh
curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  "$API_URL/api/webhooks/deliveries?limit=50&webhook_id=$WEBHOOK_ID"
```

Inspect `status`, `attempt_count`, `response_status`,
`response_body_snippet`, `last_error`, `next_retry_at`, and `updated_at`.
The response snippet is limited to 512 characters. Look up the matching
delivery ID in backend logs (`[webhooks]` or `[campaign-webhooks]`) and use its
request ID when correlating related logs.

| Symptom | Checks |
|---|---|
| `retrying` | Check the receiver's availability, TLS certificate, response code, and `next_retry_at`. The poller will retry due deliveries. |
| `delivering` for over 25 seconds | Check backend logs and receiver latency. The lease poller should reclaim an abandoned request. |
| `failed` with an HTTP status | Check the receiver response and its logs. Non-2xx responses are retried until the attempt limit. |
| `failed` with a URL validation error | Confirm the URL is valid HTTPS and resolves to an allowed public destination. |
| Receiver rejects a signature | Verify the endpoint secret, timestamp freshness, exact raw body bytes, and `sha256=` hex header. Do not parse/reserialize JSON before verifying. |
| Receiver processes the same event twice | Deduplicate on `X-CrowdPay-Delivery-Id`; a receiver may have accepted a request even when CrowdPay did not receive its response. |

`GET /api/webhooks/deliveries` exposes user/developer webhook history. Campaign
delivery rows use a separate table and are not exposed by that endpoint; use
the approved database observability and backend logs for those records.

## Replay and terminal failures

Automatic retry is the supported replay mechanism while a delivery is in
`retrying`. The application has no public endpoint to manually requeue a
terminal `failed` delivery. Do not edit delivery rows directly to force a
replay. Fix the endpoint first, then coordinate with a maintainer on a safe
replay; emitting a new application event may create a new delivery ID and can
repeat downstream side effects.

Disabled/revoked endpoints and unsafe URLs fail without repeated delivery.
Resolve endpoint configuration before creating or enabling a replacement.
