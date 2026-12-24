# Add rate limiting to public high-read endpoints as needed (#525)

## Summary
Add rate limiting to public high-read endpoints as needed. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/middleware/publicReadGuards.js` (new or updated): add rate limiting to public high-read endpoints as needed.
- `backend/src/middleware/publicReadGuards.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] Public campaign/SEO/embed/stats endpoints get rate-limit keys and cache headers.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #525
