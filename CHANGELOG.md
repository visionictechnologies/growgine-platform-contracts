# Changelog

This log records verified project milestones; it is not a claim that the Control Tower or external products are production-ready.

## 2026-12-01

### Added
- Phase 1 Control Tower foundation: sign-in, product/module registry, partner/customer reference records, roles/members, local invitation records, overview, and audit activity.
- Replit-managed Clerk integration, development PostgreSQL schema, generated API contracts, verified-email initial Super Admin bootstrap, and permission checks.
- Small-core-team operating model, canonical architecture/roadmap/security/deployment/operations docs, API/database/development docs, and requirement traceability matrix.

### Verified
- Workspace typecheck and build passed.
- Public sign-in/sign-up pages rendered in preview.
- API health returned 200; unauthenticated protected requests returned 401.

### Not verified / not included
- Authenticated dashboard/CRUD walkthrough, live product API integration, production migration/deployment, billing, email delivery, tenant provisioning/isolation, backup restore, or scale tests.
- Growdine remains planned and unimplemented.
