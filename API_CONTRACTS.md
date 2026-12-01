# API Contracts

## Source of truth

`lib/api-spec/openapi.yaml` is the Control Tower API contract source. Generated React Query hooks and Zod request/response schemas must be regenerated with `pnpm --filter @workspace/api-spec run codegen` after contract changes. Server routes validate input/output against the generated schemas.

## Current API surface

The shared Express service mounts under `/api`. The Control Tower contract includes:

- Session/authorization status.
- Dashboard overview and recent activity.
- Product and module list/create/update.
- Submodule list/create/update.
- Partner and customer list/create/update.
- Plan catalog create/list, immutable version creation/list, approval, and retirement.
- Partner/customer entitlement grant, transition, history, and effective-access resolution.
- Role list/create/update.
- Member list/update.
- Invitation list/create/revoke.
- Draft, versioned plan definitions with product/module/submodule items, limits, eligibility, approval, and retirement.
- Partner/customer plan or direct product/module/submodule grants, including scheduled access, suspend/reactivate/revoke, immutable event history, and expiry recording during evaluation.
- Account-wide effective product/module access plus per-capability entitlement resolution.

Protected data routes require a verified signed-in identity and database-backed permission. Session status is used by the UI to distinguish an authenticated account from a Control Tower member. New permissions are `plans:read`, `plans:manage`, `plans:approve`, `entitlements:read`, and `entitlements:manage`; no existing role receives these permissions automatically. Super Admin wildcard access follows the current role model.

## Plan and entitlement rules

- Plan approval only makes a specific immutable version eligible for grants. It does not publish, price, sell, invoice, or charge a product.
- Grant creation validates registered catalog references, account status, plan approval, target eligibility, and date ordering. Trial and temporary grants require expiry.
- Grant transitions use an expected version; stale writes conflict. Revocation is terminal and history is retained.
- `GET /control-tower/entitlements/resolve` evaluates a Control Tower decision, but does not itself integrate with or enforce Growgine AI/BuildOS product API or AI tool access.
- Partner-sourced customer grants fail closed until a verified partner identity and tenant-scoped authorization context are implemented.
- Expiry is computed from the stored time window and denies access at resolution time. The first grant-list or access-resolution read after expiry persists an expiry event; there is no background expiry worker.
- The versioned plan/grant schema must be reconciled with the earlier empty draft tables in development before schema push; inspect the diff and obtain approval before applying changes described in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## Integration boundary

No Growgine AI or Ashraya BuildOS live adapter is implemented. Effective entitlement resolution is currently an administrative Control Tower view, not product-side authorization. Their public source and API patterns were audited; no live endpoint, credential, webhook, or deployment was verified. Growdine has no app/API. Do not create adapters until owners approve API contracts, authentication, scopes, and test environments.

## Contract quality gates

- Use explicit versions and backward-compatible changes where possible.
- Validate user input and reject unknown or invalid references.
- Enforce authorization and tenant/product scope in the server, not only the UI.
- Use idempotency and correlation for provisioning, billing, webhooks, and cross-service workflows.
- Never include secrets or unrestricted object/database access in API responses.
- Add contract and denial tests for every new integration surface.

See [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) for the evidence-backed status of current endpoints.
