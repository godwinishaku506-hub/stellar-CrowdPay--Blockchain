# Make Soroban provisioning state machine explicit (#516)

## Summary
Make Soroban provisioning state machine explicit. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/services/sorobanProvisioningState.js` (new or updated): make soroban provisioning state machine explicit.
- `backend/src/services/sorobanProvisioningState.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] Transitions for pending/verified/failed are defined and enforced.
- [x] Admin visibility exposes retry eligibility.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #516
