# Phase 3 Entitlement Test Report

## Current result

**Status: partial implementation; not a Phase 3 exit approval.**

The Control Tower entitlement resolver and policy helpers have 20 passing unit tests. The full workspace typecheck and production build passed when run with the required `PORT` and `BASE_PATH` environment values. The additive schema has not been applied to the development database, so database-backed API behavior, transactional audit persistence, authenticated role enforcement, and real concurrency remain unverified.

Growgine AI subscription compatibility was not tested because its repository source was unavailable during this implementation. No subscription data or product repository was changed.

## Unit test evidence

Command:

```text
pnpm --filter @workspace/growgine-control-tower exec tsx --test ../api-server/src/lib/entitlements.test.ts
```

Result: **20 passed, 0 failed.**

| Scenario | Result |
| --- | --- |
| Active module grant permits access | Pass |
| Missing module grant denies access | Pass |
| Expired grant denies access | Pass |
| Future grant remains scheduled | Pass |
| Suspended customer account denies access | Pass |
| Reactivating a suspended grant restores access | Pass |
| Missing module dependency denies access | Pass |
| Each module dependency needs a grant | Pass |
| Partner-issued grant requires matching partner authority | Pass |
| Grant for a different customer cannot cross scope | Pass |
| Approved plan grant returns version-pinned limits | Pass |
| Draft plan version cannot authorize a grant | Pass |
| Partner tier and customer type allowlists are evaluated for issuance | Pass |
| Changing tier/type after issuance does not silently revoke pinned access | Pass |
| Retiring a version does not revoke grants already pinned to it | Pass |
| Submodule grant does not authorize a sibling submodule | Pass |
| Submodule dependencies require their own grants | Pass |
| Customer-limit boundary blocks at capacity and permits below it | Pass |
| Stale transition version is rejected | Pass |
| Revocation is terminal | Pass |

## Not yet verified

- API integration tests for unauthorized roles, malformed requests, reference validation, and response contracts.
- Database-backed plan approval, grant creation, transition, and history persistence in one transaction.
- Database-level concurrent transition/customer-creation race tests.
- Automatic persisted expiry events. The resolver denies access once `expiresAt` is reached, but a scheduled expiry-event worker is not implemented.
- Product API/AI-tool enforcement. Current decisions are returned only by the Control Tower resolver.
- Any Growgine AI subscription behavior or compatibility mapping.

## Required next gate

Review the additive development-only schema impact in `DATABASE_DESIGN.md` and approve it before the development schema push. Then run authenticated API and UI checks against the migrated development database. No production migration or production data change is included.
