# Implementation Roadmap

This roadmap preserves the original Phase 0–8 sequence. The small-team priorities are an overlay: they do not bypass dependencies, product-owner decisions, security gates, or approval requirements. See [MASTER_REQUIREMENTS.md](MASTER_REQUIREMENTS.md) for the source hierarchy and non-negotiable constraints.

## Status key

- **Complete:** evidence-backed exit criteria have passed.
- **In progress:** implementation exists but one or more exit criteria remain.
- **Blocked:** a required decision, contract, or access path is missing.
- **Not started:** no implementation is claimed.

## Original phases

| Phase | Scope and exit gate | Current status |
| --- | --- | --- |
| **0 — Audit and architecture** | Audit the workspace and available product source; document ownership, reuse, boundaries, contracts, risks, and target architecture. Exit when sources and target boundaries are recorded. | **Complete for source audit.** Growgine AI and Ashraya BuildOS public source were reviewed. Live deployments, databases, credentials, and integrations were not verified. Growdine is planned and unimplemented. |
| **1 — Control Tower foundation** | Super Admin sign-in and roles; product/module registry; partner/customer records; audit; working admin UI/API. Exit only after authenticated CRUD, permissions, audit completeness, dependency rules, and migration safety are verified. | **In progress.** The application, API, development schema and described workflows exist; build/typechecks and unauthenticated denial checks passed. Signed-in end-to-end workflows and full acceptance tests remain unverified. Read-only adapter health/contract surfaces remain blocked on approved product API contracts. |
| **2 — Partner and white-label engine** | Hierarchy, delegated catalogue/pricing, self-service, branding/domains, customer provisioning. Exit after scope isolation, idempotency, inheritance, retry/recovery, and partner acceptance tests pass. | **In progress.** Partner-scoped access, inherited catalogue/branding controls, customer onboarding records, recoverable provisioning, and partner/Super Admin screens are implemented in code. The additive onboarding schema awaits explicit development approval; authenticated acceptance tests and product-side tenant activation remain outstanding. |
| **3 — Subscription and entitlement engine** | Product/module plans, grants, lifecycle, billing boundary, commissions, and tax rules. Exit after commercial decisions, trusted payment verification, lifecycle, and entitlement tests pass. | **Partially implemented; not complete.** The non-billing versioned plan/grant control plane, resolver, role-gated API, admin screens, customer-cap enforcement, and resolver/policy tests are in code. Its additive schema is present in development after prior approval. Expiry is event-audited on the first grant-list or access-resolution read after the time boundary; no background expiry worker exists. Authenticated API/database end-to-end checks remain pending, and product API/tool enforcement is not integrated. Keep Growgine AI's subscription system as the source of truth until a reviewed and approved integration decision. No prices, payment provider, invoices, tax rules, or commissions were added. |
| **4 — Unified business workspace** | Multi-product access, entitlement-driven navigation, dependency resolution, and customer experience. Exit after cross-product authorization, disabled-module behavior, identity mapping, and contract tests pass. | **Not started.** Depends on Phase 2/3 foundations and product contracts. |
| **5 — Universal AI orchestration** | Provider facade, tool registry, context, text/voice, permission checks, audit, and usage monitoring. Exit after permission-denial, confirmation, isolation, and usage tests pass. | **Not started in the Control Tower.** Growgine AI has source-audited AI/provider capabilities; no Control Tower integration is claimed. |
| **6 — Product integrations** | Per-product API/event adapters and future product registration. Exit after approved contracts, identity/data mapping, reconciliation, and contract tests pass. | **Not started as a live integration.** Public sources are available for Growgine AI and Ashraya BuildOS; access to live services and owner-approved integration contracts are not verified. Growdine cannot be integrated before it exists. |
| **7 — Commercial marketplace** | Product/module catalogue, bundles, add-ons, and safe self-service purchasing/provisioning. Exit after commercial approvals, entitlement, billing, and provisioning tests pass. | **Not started.** |
| **8 — Security, performance, and release** | Security/privacy review, scale tests, backup/recovery, production migration, and controlled release. Exit only with measured tests, recovery evidence, and an approved release checklist. | **Not started.** No production release or scale result is claimed. |

## Small-team priority overlay

| Priority | Capabilities | Roadmap placement and dependency |
| --- | --- | --- |
| **1 — Core administration** | Command centre, hierarchy, partner self-service, provisioning, isolation, module entitlements | Finish Phase 1 foundation; deliver hierarchy/portals in Phase 2; entitlements in Phase 3. Isolation tests gate partner/customer writes and self-service. |
| **2 — Commercial automation** | Subscriptions, billing, renewals, commissions, customer lifecycle | Phase 3; requires owner-approved pricing, tax/legal review, payment adapter decision, and trusted webhook verification. |
| **3 — Small-team operations** | Support, AI assistant, notifications, workflows, knowledge base | Phases 5–7 by dependency: identity/contracts first; provider integrations, permissions, and consent before automation or customer communications. |
| **4 — Reliability and scale** | Monitoring, incidents, resource cost, backups/recovery, release management, load/security tests | Phase 8, with baseline health/logging established earlier. Infrastructure capacity remains unclaimed until measured. |
| **5 — Business intelligence** | Health scores, partner performance, churn, adoption, recommendations | After reliable tenant, entitlement, usage, billing, and support events exist; use permission-scoped aggregates. |

## Immediate Phase 1 continuation

1. Keep the existing app, API, schema, generated contracts, and product boundary intact.
2. Have the initial Super Admin sign in with the configured verified email; the preview's authenticated admin UI could not be exercised by the agent's unauthenticated browser.
3. Run authenticated CRUD, role/permission denial, audit completeness, dependency, and database development-schema checks using a dedicated development identity.
4. Confirm an owner-approved read-only API contract/health surface for Growgine AI and Ashraya BuildOS before implementing it. Do not substitute repository access for API authorization.
5. Record each result in [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md); do not mark Phase 1 complete until its exit gate passes.

## Immediate Phase 2 Milestone #5 continuation

1. Review the exact additive partner-onboarding schema impact in [DATABASE_DESIGN.md](DATABASE_DESIGN.md); do not push it until the user explicitly approves the development database change.
2. After approval, apply the development-only schema and run isolated authenticated partner, sub-reseller, and Super Admin flows, including role denial, failures/retry, suspension/reactivation, audit, duplicate submissions, and concurrent capacity checks.
3. Keep customer records inactive until grant, product integration, and final activation verification succeed. No product tenant, entitlement, email, or custom domain is activated by the onboarding portal.

## Immediate Phase 3 continuation

1. Verify the already-approved development schema, authenticated CRUD, role denials, transactional history, expiry behavior, and customer-cap concurrency.
2. Keep Growgine AI subscriptions authoritative in their existing system; its repository source was unavailable for this implementation, so no subscription internals or compatibility behavior were assumed.
3. Keep product API/tool enforcement blocked until each product owner approves a versioned adapter contract and test environment.
4. Do not mark Phase 3 complete until end-to-end API enforcement, expiry-history, and product-boundary tests pass. Billing, tax, commissions, and commercial pricing remain separate decisions.

## Cross-phase gates

- No production migration, deployment, payment, email, customer provisioning, or other external action without its required owner approval.
- Preserve Growgine AI and BuildOS data/identity ownership; do not modify their repositories in this roadmap work.
- Treat compliance, Indian privacy/tax rules, and provider capabilities as decisions requiring qualified review, not assumptions.
- New phase work must include user-visible behavior, server-side enforcement, tests, operational failure handling, and documentation.
