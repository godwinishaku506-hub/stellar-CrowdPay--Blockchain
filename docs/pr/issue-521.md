# Fix webhook dispatcher logging to use structured logger (#521)

## Summary
Fix webhook dispatcher logging to use structured logger. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/services/webhookLogFields.js` (new or updated): fix webhook dispatcher logging to use structured logger.
- `backend/src/services/webhookLogFields.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] console.error replaced by logger.error with delivery/rule context fields.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #521
