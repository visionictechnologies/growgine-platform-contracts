# API Contracts

## Source of truth

`lib/api-spec/openapi.yaml` is the Control Tower API contract source. Generated React Query hooks and Zod request/response schemas must be regenerated with `pnpm --filter @workspace/api-spec run codegen` after contract changes. Server routes validate input/output against the generated schemas.

## Current API surface

The shared Express service mounts under `/api`. The Control Tower contract includes:

- Session/authorization status.
- Dashboard overview and recent activity.
- Product and module list/create/update.
- Partner and customer list/create/update.
- Role list/create/update.
- Member list/update.
- Invitation list/create/revoke.

Protected data routes require a verified signed-in identity and database-backed permission. Session status is used by the UI to distinguish an authenticated account from a Control Tower member.

## Integration boundary

No Growgine AI or Ashraya BuildOS live adapter is implemented. Their public source and API patterns were audited; no live endpoint, credential, webhook, or deployment was verified. Growdine has no app/API. Do not create adapters until owners approve API contracts, authentication, scopes, and test environments.

## Contract quality gates

- Use explicit versions and backward-compatible changes where possible.
- Validate user input and reject unknown or invalid references.
- Enforce authorization and tenant/product scope in the server, not only the UI.
- Use idempotency and correlation for provisioning, billing, webhooks, and cross-service workflows.
- Never include secrets or unrestricted object/database access in API responses.
- Add contract and denial tests for every new integration surface.

See [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) for the evidence-backed status of current endpoints.
