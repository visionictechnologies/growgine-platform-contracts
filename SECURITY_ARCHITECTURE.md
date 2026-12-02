# Security Architecture

## Security boundary

The Control Tower is a separate control-plane application. Growgine AI, Ashraya BuildOS, and Growdine retain their own identity systems, business data, APIs, and permission authorities. The user reports Growdine is being developed in Claude Code, but that implementation has not been inspected here. No shared identity federation or product database access is implemented.

## Current Control Tower controls

- Replit-managed Clerk authentication with same-origin session cookies.
- API identity must be signed in and have a verified email.
- Initial Super Admin bootstrap is a one-time claim for the configured verified email; the bootstrap does not reopen after claim.
- Database-backed roles and permissions are checked server-side for protected routes.
- UI navigation and pages are permission-aware but do not replace server enforcement.
- Request payloads are validated against generated Zod schemas.
- Product/module and partner relationships are validated for referenced IDs and cycles.
- Application writes record audit events transactionally; the API exposes audit data as read-only.
- Plan and entitlement APIs use distinct read/manage/approve permissions; these are recognized by the server but are not added to other roles by default.
- Grants are account-scoped, idempotent, versioned, and time-bounded. Creation and transitions record actor, reason, and before/after events in the same transaction.
- Plan versions are immutable and grant records pin to a version. Approval only enables future grants, not billing or public sale; retirement does not modify already issued grants.
- Stale entitlement transitions are rejected with optimistic version checks; revocation is terminal and no deletion route exists.
- Partner customer-count limits are enforced when creating or reassigning customer records, under a transaction lock on the partner record.
- Partner-issued grants are rejected until the API has a verified partner identity and tenant scope; UI visibility alone is not treated as authorization.
- Access invitations are local records; recipients claim access through matching verified sign-in. No email is sent by the current application.
- The initial admin email and Clerk values are managed through workspace configuration, never source files.

## Important limits

- Authenticated dashboard, CRUD, invitation claim, and role-specific denial paths were not verified in a signed-in preview session.
- Current partner/customer directory access is internal and permission-gated, but a complete partner/customer tenant hierarchy and row-level delegated isolation do not exist.
- The resolver currently protects Control Tower decisions only; product APIs and AI tools do not call it, so it is not product-side enforcement.
- Expiry dates deny access at resolution time, but a scheduled worker that records an explicit expiry event is not implemented.
- Phase 3 tables/columns are applied to development after approval; authenticated database-backed routes must not be treated as verified until their signed-in checks pass.
- Mutable account tier/type eligibility is checked at grant issuance and pinned; later label changes do not silently remove access.
- Audit append-only behavior is an application API rule, not a claim that a database administrator cannot alter underlying storage.
- Rate limiting, suspicious-login alerts, export/deletion workflows, retention controls, incident response, penetration tests, and independent privacy/legal review are not complete.
- No production secrets, database, identity configuration, or deployment was inspected in this milestone.

## Target controls before delegated or commercial use

1. Add tenant, partner, company, branch, and product/module scope to every API read/write path.
2. Test cross-partner and cross-tenant denial at the server and data-query layers.
3. Define identity mapping explicitly; do not merge product user stores or trust matching email alone as authorization.
4. Require verified, scoped access for privileged support; record justification, duration, and access events.
5. Add webhook signature verification, rate limits, abuse controls, safe audit payloads, session/revocation policy, and recovery procedures.
6. Review data retention, export, deletion, consent, and applicable privacy requirements with qualified owners.
7. Require explicit human confirmation for financial, security, access, and destructive actions, including AI-suggested operations.
8. Keep credentials in Replit Secrets or approved managed integrations. Never log, commit, or include credentials in prompts or documentation.

## Approval-sensitive operations

Human approval is required before production migration/deployment, paid resource changes, payment/refund/payout, pricing/commission updates, account suspension affecting customers, data export/deletion, security policy changes, or external communications without configured consent and delivery policy.

For implementation status and test evidence, see [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md).
