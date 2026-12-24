# Validate milestone release inputs with shared schema (#518)

## Summary
Validate milestone release inputs with shared schema. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/services/milestoneReleaseValidation.js` (new or updated): validate milestone release inputs with shared schema.
- `backend/src/services/milestoneReleaseValidation.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] Manual checks replaced by shared-schema validation with consistent errors.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #518
