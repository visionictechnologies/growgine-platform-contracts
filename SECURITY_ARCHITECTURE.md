# Security Architecture

## Security boundary

The Control Tower is a separate control-plane application. Growgine AI and Ashraya BuildOS retain their own identity systems, business data, APIs, and permission authorities. Growdine has no implementation yet. No shared identity federation or product database access is implemented.

## Current Control Tower controls

- Replit-managed Clerk authentication with same-origin session cookies.
- API identity must be signed in and have a verified email.
- Initial Super Admin bootstrap is a one-time claim for the configured verified email; the bootstrap does not reopen after claim.
- Database-backed roles and permissions are checked server-side for protected routes.
- UI navigation and pages are permission-aware but do not replace server enforcement.
- Request payloads are validated against generated Zod schemas.
- Product/module and partner relationships are validated for referenced IDs and cycles.
- Application writes record audit events transactionally; the API exposes audit data as read-only.
- Access invitations are local records; recipients claim access through matching verified sign-in. No email is sent by the current application.
- The initial admin email and Clerk values are managed through workspace configuration, never source files.

## Important limits

- Authenticated dashboard, CRUD, invitation claim, and role-specific denial paths were not verified in a signed-in preview session.
- Current partner/customer directory access is internal and permission-gated, but a complete partner/customer tenant hierarchy and row-level delegated isolation do not exist.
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
