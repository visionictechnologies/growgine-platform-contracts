# Implementation Traceability

This matrix maps every section of the small-core-team extension to the original roadmap. Status describes the **current project implementation**, not the aspirational target. “Partial” means only the listed slice exists; a screen or seed record is not counted as end-to-end capability.

## Evidence baseline — December 1, 2026

- Phase 2/3 OpenAPI code generation, full workspace typechecks, and `PORT=18411 BASE_PATH=/ pnpm run build` passed.
- Thirty-one pure resolver, partner-scope, onboarding, lifecycle, and customer-capacity tests passed.
- `/api/healthz` returned HTTP 200.
- Unauthenticated requests to Control Tower overview, partners, and customers returned HTTP 401.
- Public landing and sign-in/sign-up pages rendered in preview. The user subsequently confirmed signing in and navigating all menus; the development bootstrap claim and active Super Admin membership are confirmed. This is an access/navigation smoke test, not verification of partner onboarding or role-isolation workflows.
- The Phase 2 development schema was applied after explicit approval. Post-push inspection confirmed all eight tables and partner-scope columns; memberships and invitations had zero rows at that check. No production migration or product database change was performed.
- No live product API, production database, email delivery, payment provider, backup restoration, load test, or production deployment was verified.

## Extension sections

| Extension | Original phase | Status | Evidence / tests | Dependency and next action |
| --- | --- | --- | --- | --- |
| **1. Preserve project state and document it** | 0–8, cross-cutting | Documented | Original directive, accepted audit, repository addendum, current code/docs retained as separate sources. | Keep this matrix current; do not edit the attached source prompts. |
| **2. Super Admin and small central team** | 1, 2, 5, 8 | Partial | One-time verified-email Super Admin bootstrap and internal role records exist; a three-role human operating model is documented here. | Add separate delegated roles only with tenant and scope policies; do not require one account per suggested job title. |
| **3. Complete Super Admin command centre** | 1, 3, 5, 8 | Partial | Overview counts, registry pages, access records, and audit view exist. Build passed; authenticated data was not inspected in preview. | Expand only after authoritative billing, usage, support, and monitoring data sources exist; add filters and exports with permission tests. |
| **4. Partner management engine** | 2, 3 | Partial | Parent/child partner hierarchy, partner-scoped memberships/invitations, inherited catalogue/branding restrictions, server-side partner isolation, customer-count checks, and partner portal routes/UI are implemented in code; additive schema is applied in development. | Run isolated authenticated partner/sub-reseller and limit-concurrency acceptance tests. |
| **5. White-label customer provisioning** | 2 | Partial | A guided wizard records customer profile, product/module intent, branding requests, onboarding tasks, and recoverable provisioning history. Customer records remain inactive until entitlement, integration, and activation checks pass; product tenants/domains are not provisioned. The additive schema is applied in development. | Verify the full authenticated workflow, failure/retry recovery, suspension/reactivation, and audit behavior. |
| **6. Module entitlements** | 3, 4, 6 | Partial | Versioned plans/grants, server-side resolve API, account lifecycle, dependency checks, history events, idempotency, optimistic transitions, customer caps, and expiry event persistence on access evaluation are implemented in code. Partner portal selections do not issue grants; Super Admin entitlement permissions remain authoritative. | Verify authenticated DB-backed API and role-denial cases, then add product API/tool adapters. |
| **7. Subscription and commercial management** | 3, 7 | Not implemented in Control Tower | The plan catalogue is explicitly non-commercial: it has no prices, subscription authority, checkout, billing, invoices, tax, payment provider, or commissions. Growgine AI remains the user-designated source of truth; its repository source was not accessible during this implementation, so no internals were assumed or changed. | Preserve Growgine AI authority; review a future adapter/source-of-truth decision. Separately approve pricing, tax treatment, payment provider, and any commercial automation before implementation. |
| **8. Partner commissions** | 3 | Not implemented | No commission ledger, statements, approvals, or payout process in Control Tower. | Requires approved partner terms, billing source events, immutable ledger, reconciliation, and human payout approval. |
| **9. AI operations assistant** | 5 | Not implemented in Control Tower | No Control Tower AI gateway/tool registry. Growgine AI source contains AI capabilities; not connected to this app. | Requires approved product APIs, permission-scoped tools, cost/usage policy, and confirmation/audit rules. |
| **10. Support and partner success** | 5 | Not implemented | No ticket/help-centre/triage workflow in the Control Tower. | Define ownership, SLA, severity, privacy boundaries, product context, and escalation policy. |
| **11. Communications and notifications** | 2, 3, 5 | Partial | Access-invitation records can be created/revoked and claimed after matching verified sign-in; no email is sent. No shared notification engine. | Select approved delivery providers, consent rules, templates, retries, and delivery tracking. |
| **12. Self-service identity/access management** | 1, 2, 4, 8 | Partial | Clerk session, verified-email bootstrap, roles, partner-scoped members/local invitations, and permission-gated partner/customer APIs exist. No cross-product federation, customer-user access, branch scope, or complete MFA/session policy is claimed. | Verify authenticated role and tenant-isolation flows; preserve each product's current identity. |
| **13. Monitoring and incident management** | 8 | Not implemented beyond health check | `/api/healthz` returned 200. No metrics, alerts, incident lifecycle, background-job monitoring, or tenant impact dashboard. | Define measured signals, thresholds, ownership, alert deduplication, and incident runbook. |
| **14. Release and update management** | 8 | Not implemented | Workspace builds run; no tenant rollout, feature-flag, canary, or rollback workflow was tested. | Define staging/release approvals, product compatibility, migration checks, and rollback evidence. |
| **15. Resource and cost management** | 8 | Not implemented | No per-product/tenant cost accounting or resource dashboard. | Use only available measured billing/usage data; label estimates; require approval before paid capacity changes. |
| **16. Customer success and growth intelligence** | 4, 7 | Not implemented | No onboarding/adoption/health/churn signals or recommendation engine. | Requires tenant identity, consent-aware usage events, subscription/support integration, and explainable scoring rules. |
| **17. Knowledge base and operations documentation** | 0, 5 | Partial | Architecture, roadmap, operations, development, API, and database docs exist after this milestone. No customer/partner search portal or role-scoped AI retrieval exists. | Establish content ownership, access tiers, freshness, support workflows, and user-facing help experience. |
| **18. Backup and disaster recovery** | 8 | Not verified | No backup retention, restore test, RTO/RPO, or recovery evidence was supplied or executed here. | Confirm environment-specific capabilities and requirements; test restoration away from production before making recovery claims. |
| **19. Security, privacy, and compliance** | 1, 2, 3, 5, 8 | Partial | Verified-session/role checks, validation, audit writes, and unauthenticated 401 checks exist. No tenant isolation acceptance suite, rate-limit/security assessment, retention/export workflow, or legal compliance review was run. | Add isolated role/tenant tests; review privacy, retention, export, privileged support, and incident obligations with qualified owners. |
| **20. Automated operating workflows** | 2, 3, 5, 7 | Not implemented | No visual workflow engine, triggers, approvals, retry or execution history. | Build only after the underlying provisioning, billing, communication, and incident APIs have stable idempotency contracts. |
| **21. Natural-language command centre** | 5 | Not implemented | No natural-language Control Tower interface. | Depends on permission-controlled tool registry, verified entity scoping, approval UX, audit and AI budget controls. |
| **22. Performance and scale** | 8 | Not validated | No 100/250/500/1,000 concurrent-user tests or measured tenant capacity. | Establish realistic workloads, pagination/index review, rate limits, queues and observability; publish only actual test results. |
| **23. Non-technical administration** | 1–5 | Partial | Responsive partner dashboard, guided customer onboarding, status/history views, and Super Admin provisioning review exist in code. Financial approvals, product-side activation, alert explanations, and AI assistance are not implemented. | Complete authenticated acceptance testing and apply only the approved additive development schema. |
| **24. Priority and implementation sequence** | 0–8 | Documented | Priority overlay mapped in `IMPLEMENTATION_ROADMAP.md` to the original phases and dependencies. | Keep it subordinate to phase gates and product-owner/security approvals. |
| **25. Development and approval rules** | 0–8, cross-cutting | Documented | Source prompts remain in `attached_assets`; no product repo, production DB, or deployment was changed in this milestone. | Require tests, review, evidence, and environment-specific approval at each implementation milestone. |
| **26. Immediate actions and final business principle** | 0–8 | Partially addressed | Canonical roadmap, status matrix, and operations model now exist. Phase 1 remains in progress; authenticated and adapter checks remain outstanding. | Complete Phase 1 exit tests; create later implementation tasks only when gates and inputs are ready. |

## Phase 1 current status

**Implemented in development:** Control Tower web artifact; Clerk-backed sign-in foundation; existing PostgreSQL schema; product/module/submodule, partner/customer, roles/memberships/invitations, bootstrap claim, and audit records; generated OpenAPI client/Zod contracts; server-side access checks; initial registry data on authenticated session.

**Verified:** workspace build/typechecks; public sign-in/sign-up render; API health; anonymous denial from protected endpoints; no production or product database changes.

**Not verified:** initial Super Admin claim through real sign-in, authenticated dashboard and CRUD, role-specific read/write denial, audit completeness, invitation claim, full dependency scenarios, tenant isolation, and mobile behavior.

**Blocked/deferred:** read-only product adapter health/contract probes until API contracts and integration access are explicitly approved. No live integration is claimed.

## Phase 2 Milestone #5 status

**Implemented in code:** partner-scoped access and hierarchy checks; inherited catalogue and branding policy; dashboard search/filter/sort/pagination; customer onboarding and profile/selection updates; append-only operation history; idempotent creation/retry; customer-limit checks for creation, reassignment, and hierarchy changes; and partner/Super Admin lifecycle controls.

**Verified:** OpenAPI generation, API/web/full-workspace typechecks, and pure tests for partner scope decisions, transition rules, customer-capacity arithmetic, catalogue intersection, onboarding progress, and operational activation.

**Not verified:** the new schema has not been pushed; signed-in partner and Super Admin workflows have not been exercised end to end; concurrent PostgreSQL writes, retry persistence, audit completeness, and cross-partner IDOR scenarios remain unverified. Product integration and activation intentionally fail closed because no approved adapters are connected.

## Phase 3 entitlement implementation status

**Implemented in code and applied to the development schema after prior approval:** draft/versioned plans; product/module/submodule plan items; allowlists and limits; approval/retirement; direct and plan-based partner/customer grants; scheduled and time-bounded access; audit/history; suspend/reactivate/revoke with optimistic versioning; account-wide and per-capability access resolution; role-gated plan/entitlement UI; and partner customer-count enforcement.

**Verified:** OpenAPI code generation; workspace typecheck; 21 pure resolver/policy tests, including full-product module inheritance, expiration, suspension, tenant isolation, dependencies, partner authority, plan eligibility pinning, customer limits, version retirement, concurrency, and terminal revocation.

**Not verified:** authenticated DB-backed CRUD and authorization denial cases against the versioned schema, transactional event persistence, multi-user database race tests, product API/tool enforcement, or Growgine AI subscription compatibility. Expiry audit events are persisted on the first post-expiry access evaluation; no background worker is present. No commercial settings or billing authority were selected.

## Status maintenance

Update this matrix whenever implementation or evidence changes. A feature is not “implemented” solely because an API route, screen, schema, or seed record exists; its permissions, failure behavior, persistence, audit, and relevant tests must also pass.
