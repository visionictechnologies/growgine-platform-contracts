# Changelog

This log records verified project milestones; it is not a claim that the Control Tower or external products are production-ready.

## 2026-12-01

### Added
- Phase 1 Control Tower foundation: sign-in, product/module registry, partner/customer reference records, roles/members, local invitation records, overview, and audit activity.
- Replit-managed Clerk integration, development PostgreSQL schema, generated API contracts, verified-email initial Super Admin bootstrap, and permission checks.
- Small-core-team operating model, canonical architecture/roadmap/security/deployment/operations docs, API/database/development docs, and requirement traceability matrix.
- Phase 3 entitlement-control-plane code: submodule registry, immutable plan versions, account-scoped grants, effective resolver, transitions/history, role-gated admin pages, and partner customer-limit enforcement. No pricing or billing behavior was added.
- Phase 2 Milestone #5 partner onboarding and recoverable provisioning: scoped portal APIs, inherited catalog/branding, customer wizard and operation history, plus Super Admin review. The approved additive schema is applied to development only; no email or product adapter was added.

### Verified
- Workspace typecheck and build passed.
- Public sign-in/sign-up pages rendered in preview.
- API health returned 200; unauthenticated protected requests returned 401.
- OpenAPI code generation, full workspace typecheck/build, and 31 pure resolver, partner-scope, onboarding, lifecycle, and capacity tests passed.

### Not verified / not included
- Authenticated dashboard/CRUD walkthrough, live product API integration, production migration/deployment, billing, email delivery, tenant provisioning/isolation, backup restore, or scale tests.
- Phase 2 and Phase 3 additive schemas were applied to the development database after approval; authenticated database-backed API enforcement and transactional history are not yet verified. Product API/tool adapters and explicit automated expiry history remain outstanding.
- Growdine remains planned and unimplemented.
