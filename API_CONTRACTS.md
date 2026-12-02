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
- Partner portal summary, inherited product/module catalogue, paginated customer search, customer profile/selection updates, onboarding tasks, and partner-scoped provisioning details/transitions.
- Super Admin provisioning queue, operation details/events/tasks, transitions, and customer lifecycle controls.
- Partner catalogue and branding-policy management, with inherited restrictions.
- Draft, versioned plan definitions with product/module/submodule items, limits, eligibility, approval, and retirement.
- Partner/customer plan or direct product/module/submodule grants, including scheduled access, suspend/reactivate/revoke, immutable event history, and expiry recording during evaluation.
- Account-wide effective product/module access plus per-capability entitlement resolution.

Protected data routes require a verified signed-in identity and database-backed permission. Session status is used by the UI to distinguish an authenticated account from a Control Tower member. Partner portal access uses `partner_portal:read` and `partner_portal:manage`; a partner-linked identity is denied global administration routes even if its assigned role contains a wildcard. Plan/entitlement permissions remain separately enforced; no existing role receives new permissions automatically. Super Admin wildcard access follows the current role model.

## Partner onboarding and provisioning rules

- Partner scope is derived from the signed-in membership's `partnerId` and verified against the partner hierarchy for every portal request; browser-supplied customer or partner identifiers do not grant authority.
- Partner identities cannot use global Control Tower administration routes. Suspended partner or parent records cannot use the portal.
- Customer submissions create inactive Control Tower customer records and recoverable operations; they do not create product tenants, issue grants, send invitations, or activate custom domains.
- Catalog selection is limited to the intersection of each partner ancestor's eligible scopes. Required module/submodule dependencies are checked again on submission.
- Customer-count limits count active, inactive, and suspended customer records consistently. Creation, reassignment, retry, and partner hierarchy updates use transactional scope locks and capacity checks.
- Operation transitions use idempotency keys, an expected transition version, safe retry boundaries, an append-only provisioning history, and audit entries. A stale transition returns a conflict instead of silently overwriting newer work.

## Plan and entitlement rules

- Plan approval only makes a specific immutable version eligible for grants. It does not publish, price, sell, invoice, or charge a product.
- Grant creation validates registered catalog references, account status, plan approval, target eligibility, and date ordering. Trial and temporary grants require expiry.
- Grant transitions use an expected version; stale writes conflict. Revocation is terminal and history is retained.
- `GET /control-tower/entitlements/resolve` evaluates a Control Tower decision, but does not itself integrate with or enforce Growgine AI/BuildOS product API or AI tool access.
- The partner portal does not issue entitlement grants. Grant APIs remain separately permissioned; selections stay pending until an authorized Super Admin verifies the appropriate grant and product integration.
- Expiry is computed from the stored time window and denies access at resolution time. The first grant-list or access-resolution read after expiry persists an expiry event; there is no background expiry worker.
- The additive Phase 2 partner-onboarding schema is present in development after explicit approval, alongside the prior Phase 3 schema. Authenticated API/database acceptance tests remain outstanding; no production or product database was changed.

## Integration boundary

No Growgine AI, Ashraya BuildOS, or Growdine live adapter is implemented. Effective entitlement resolution is currently an administrative Control Tower view, not product-side authorization. Growgine AI and Ashraya public source/API patterns were audited; no live endpoint, credential, webhook, or deployment was verified. The user reports Growdine development in Claude Code, but its source/API has not been inspected here. Do not create adapters until owners approve API contracts, authentication, scopes, and test environments.

## Contract quality gates

- Use explicit versions and backward-compatible changes where possible.
- Validate user input and reject unknown or invalid references.
- Enforce authorization and tenant/product scope in the server, not only the UI.
- Use idempotency and correlation for provisioning, billing, webhooks, and cross-service workflows.
- Never include secrets or unrestricted object/database access in API responses.
- Add contract and denial tests for every new integration surface.

See [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) for the evidence-backed status of current endpoints.
