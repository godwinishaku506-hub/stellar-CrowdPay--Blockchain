# Architecture and data flows

```mermaid
flowchart LR
  subgraph platform["CrowdPay backend"]
    api["Express API<br/>routes and services"]
    ledger["Ledger monitor and reconciliation"]
    dispatcher["Webhook dispatcher and retry poller"]
    api --- ledger
    api --- dispatcher
  end

  browser["Browser<br/>React + Vite"] -->|"HTTPS REST, auth cookies/tokens, SSE"| api
  wallet["Freighter wallet"] <-->|"sign user transactions"| browser
  api -->|"unsigned transaction XDR"| browser
  browser -->|"signed transaction XDR"| api

  api <-->|"users, campaigns, contributions,<br/>cursors, webhook queue"| db[("PostgreSQL")]
  api <-->|"accounts, balances, transaction submission"| horizon["Stellar Horizon"]
  horizon -->|"payment stream / REST replay"| ledger
  ledger -->|"indexed contributions and cursors"| db
  api <-->|"escrow and milestone contract calls"| soroban["Soroban RPC"]
  api <-->|"campaign image uploads"| storage["S3-compatible object storage<br/>S3 / R2"]
  api <-->|"SEP-10 auth and SEP-24 deposits"| anchor["MoneyGram / SEP-24 anchor"]
  anchor -->|"settled Stellar payments"| horizon

  dispatcher -->|"signed HMAC-SHA256 deliveries"| hooks["Creator / developer<br/>webhook endpoints"]
  kyc["KYC provider"] -->|"signed callback"| api
  email["Email provider"] -->|"bounce / complaint callback<br/>shared-token authenticated"| api
```

## Flow notes

- The browser uses the API for campaign, contribution, withdrawal, and account
  workflows. For user-authorized Stellar actions, the API prepares unsigned
  transaction XDR, Freighter signs it in the browser, and the signed XDR is
  submitted back to the API for Horizon submission. The backend separately
  monitors campaign wallets and persists indexed activity.
- PostgreSQL is the system of record for application state, ledger cursors,
  reconciliation metadata, and outbound webhook delivery state. Stellar remains
  the source for on-chain balances and transactions.
- The backend calls Soroban RPC for escrow and milestone operations. Ledger
  monitoring and balance reconciliation use Horizon.
- Campaign cover images are uploaded through the backend to configured
  S3-compatible storage. Anchor deposits are initiated through the backend's
  SEP-10/SEP-24 integration and complete as Stellar payments.
- Outbound webhooks are queued in PostgreSQL, signed by the dispatcher, and
  retried by the worker/poller. Inbound KYC and email-provider callbacks are
  authenticated separately; they are not the same flow as customer webhooks.

See [the webhook integration guide](./webhooks-integration.md) and
[the webhook delivery runbook](./webhook-delivery-runbook.md) for signing and
operations details.
