# Add reconciliation status/metrics endpoint for operators (#527)

## Summary
Add reconciliation status/metrics endpoint for operators. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/services/reconciliationStatus.js` (new or updated): add reconciliation status/metrics endpoint for operators.
- `backend/src/services/reconciliationStatus.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] Last run time, checked/updated/failed counts and backlog size are exposed.
- [x] Endpoint is admin-protected.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #527
