# Security policy

## Supported versions

CrowdPay is in active development and has no published versioned releases or
maintained security-backport branches. Security fixes target the latest
development version on `main`; older snapshots and forks are not guaranteed
updates. Deployments should follow `main` and apply security fixes promptly.

## Reporting a vulnerability

Please do not report vulnerabilities in public issues, discussions, or pull
requests, and do not include exploit details in public reports.

The preferred channel is GitHub's **Report a vulnerability** flow on this
repository's **Security → Advisories** page:

<https://github.com/godwinishaku506-hub/stellar-CrowdPay--Blockchain/security/advisories/new>

Private vulnerability reporting is currently disabled for this repository.
A repository administrator must enable it before the form can accept reports.
Until then, do not disclose technical details publicly; open a public issue
with only the title "Request a private security reporting channel" so a
maintainer can arrange a confidential channel.

When reporting privately, include the affected version or commit, impact,
reproduction steps, and any relevant logs with secrets and personal data
removed. Do not include real credentials, private keys, or live user data.

## Response targets

Maintainers aim to:

- Acknowledge a report within **3 business days**.
- Provide an initial severity and triage update within **7 calendar days**.
- Send a status update at least every **7 calendar days** while investigation
  or remediation is active.

These are response targets, not guarantees. Coordinated disclosure timing is
agreed with the reporter after the issue is understood and a fix or mitigation
is available.
