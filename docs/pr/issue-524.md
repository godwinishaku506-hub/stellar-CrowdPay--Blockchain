# Review per-route JSON/body limits for all write endpoints (#524)

## Summary
Review per-route JSON/body limits for all write endpoints. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/middleware/bodyLimits.js` (new or updated): review per-route json/body limits for all write endpoints.
- `backend/src/middleware/bodyLimits.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] Limits documented and tuned for uploads, webhooks and admin payloads; default stays 50kb.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #524
