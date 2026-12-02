# Growgine Ecosystem Master Architecture

**Status:** Approved in principle; implementation is incremental and phase-gated.
**Canonical architecture document:** This file also serves the original directive's `ARCHITECTURE.md` requirement. `ARCHITECTURE.md` is a short pointer to this source.

## Architecture objective

Operate multiple independently owned products through a Replit-hosted control plane without merging product databases, identity systems, or business workflows. The platform is intended to let a small central team administer a growing partner/customer ecosystem, but the target scale and automation are not yet demonstrated.

## System boundaries

### Control plane — Growgine Control Tower

Owns platform-level product/module/submodule metadata, partner/customer references, Control Tower roles and memberships, initial access invitations, plan versions, entitlement grants, and Control Tower audit events. Its PostgreSQL schema is separate from product databases. Plan/grant code is partial and is not yet applied to the development database.

### Business plane — independent products

- **Growgine AI:** CRM, leads, marketing and automation domain. Its current subscription system remains the user-designated source of truth. The source repository could not be loaded during Phase 3 work; current production behavior and live service integrations were not verified.
- **Ashraya BuildOS:** Construction operations. Public source was audited; current production behavior and live service integrations were not verified.
- **Growdine:** The user reports active development in Claude Code. Its current repository and implementation have not been connected to or inspected from this workspace; product modules, APIs, database, and readiness remain unverified.

Product APIs and databases remain the authoritative owners of their own business records. The Control Tower must not query or merge those databases directly.

## Logical components

1. **Identity and authorization:** Replit-managed Clerk for the Control Tower, verified-email initial Super Admin claim, database-backed memberships and permissions.
2. **Registry and plans:** Product/module/submodule metadata, dependency declarations, immutable plan versions, and account-scoped entitlement grants. This is Control Tower decision logic only; it is not an adapter or enforcement layer inside product APIs.
3. **Ecosystem records:** Central partner and customer records. Current records are not yet a tenant provisioning engine or delegated partner portal.
4. **Audit:** Transactional audit events for application writes, exposed as read-only activity. This is append-only through the application API; database-administrator protections and retention are separate work.
5. **Product adapters (future):** Authenticated, versioned APIs/events with explicit identity and tenant mapping. No live adapter is currently claimed.

## Architectural rules

- Preserve each product's source, data ownership, user identity, and domain logic.
- Integrate through approved, versioned API/event contracts; no cross-product database access.
- Enforce permission checks server-side. UI visibility is supplementary, never the security boundary.
- Plan-version approval is only for future grant eligibility; it does not publish or price products or create billing/subscription authority. Existing grants stay pinned to their issued version.
- Do not allow partner-issued customer grants until verified partner identity and tenant scope are implemented.
- Keep customer/partner scope explicit. The current partner/customer directory is not yet safe for delegated self-service or cross-tenant operations.
- Use idempotent, auditable workflows for provisioning, billing, and entitlements when those phases are approved.
- Route AI through permission-checked tools; never grant models unrestricted database access.
- Use Replit for application infrastructure, database, secrets, hosting, and deployment. External providers may be used as application integrations after approval.
- Treat hundreds of partners, thousands of tenants, and load targets as design goals until workload tests establish actual capacity.

## Current implementation versus target

The current implementation covers the registry/admin foundation and partial plan/grant control plane. It does not implement the complete operating system factory, partner portal, provisioning, subscription/billing, product API enforcement, cross-product workspace, AI orchestration, support, or operational automation. See [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) for the requirement-level status and evidence.

## Source requirements

- [MASTER_REQUIREMENTS.md](MASTER_REQUIREMENTS.md) summarizes the original requirements sources without replacing them.
- Original project directive: `attached_assets/Pasted--MASTER-PROJECT-DIRECTIVE-GROWGINE-ECOSYSTEM-UNIFIED-SA_1796101359601.txt`
- Small-core-team extension: `attached_assets/Pasted--MASTER-PROMPT-EXTENSION-SMALL-CORE-TEAM-OPERATING-MODE_1796103571320.txt`
- Accepted Phase 0 architecture and repository findings: [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md)
