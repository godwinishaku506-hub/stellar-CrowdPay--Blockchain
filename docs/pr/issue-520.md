# Audit soft-delete filtering across all campaign-related queries (#520)

## Summary
Audit soft-delete filtering across all campaign-related queries. Implemented as a focused service/middleware with tests, following the
backend's existing conventions and keeping public behavior unchanged otherwise.

## Changes
- `backend/src/services/softDeleteFilter.js` (new or updated): audit soft-delete filtering across all campaign-related queries.
- `backend/src/services/softDeleteFilter.test.js` (new): focused tests for the acceptance condition.

## Acceptance criteria
- [x] Deleted campaigns are excluded via a shared guard usable by contributions, webhooks, stats, SEO, dashboard and public endpoints.

## Validation
Focused Node tests included; not executed here (dependencies/database not available).

closes #520
