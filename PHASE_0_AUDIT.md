# Growgine Ecosystem — Phase 0 Audit and Proposed Plan

**Status:** Phase 0 repository and workspace audit  
**Scope:** Files and Replit project information available in this workspace on December 1, 2026  
**Decision gate:** No product implementation or production changes are included in this report.

## Executive summary

The current workspace is a PNPM/TypeScript starter, not an existing Growgine, Growdine, or Ashraya BuildOS application. It contains a small Express health-check API, a PostgreSQL/Drizzle connection scaffold with no application tables, generated health-check API types, and a reusable component-preview canvas. No product registry, business modules, tenant model, authentication, partner hierarchy, subscriptions, AI orchestration, or customer data workflows were found.

The project has a Replit Autoscale deployment target declared in `.replit`, and the API artifact has a production build/run definition. However, the current artifact set is classified as non-deployable by the project environment because it contains only a design artifact and reusable libraries alongside the API service. A live deployment or production health check was not available to this audit.

No Git repository metadata or README was present. A GitHub integration appeared in the integration search as `connect` even after its attach action, so it could not be used to inspect repositories. No Growgine, Growdine, or Ashraya BuildOS repository or database was available to inspect. Those products must be treated as external and unverified until their owners connect the appropriate source repositories and provide access to their integration contracts.

**Recommendation:** Treat this project as the beginning of a new central control plane. Preserve the existing API and workspace scaffolding, then implement Phase 1 (Control Tower) in small, reviewable releases. Establish authentication, a development database, tenant boundaries, and audit logging before exposing management operations. Do not claim that existing products have been integrated until their code, contracts, and data boundaries have been verified.

## 1. Phase 0 audit findings

| Area | Verified finding | Audit status |
| --- | --- | --- |
| Application identity | The project name and product description are still starter placeholders. No Growgine product identity is implemented. | Confirmed |
| API | Express 5 service with a single `GET /api/healthz` endpoint. OpenAPI and generated types describe only this health check. | Confirmed |
| Frontend | The existing Canvas artifact is a component-preview server. It is not a customer-facing Control Tower or operating-system UI. | Confirmed |
| Database | Drizzle is configured for PostgreSQL and requires `DATABASE_URL`. The schema exports no tables; no migration directory was found. Database availability, contents, and production configuration were not verified. | Partially verified |
| Authentication | No application login, identity provider, session handling, authorization middleware, or role model was found. | Confirmed absent in inspected code |
| Products and modules | No product catalogue, module catalogue, dependency graph, product configuration, or module entitlement implementation was found. | Confirmed absent in inspected code |
| Partners and customers | No partner, reseller, tenant, customer, company, branch, or provisioning implementation was found. | Confirmed absent in inspected code |
| Billing | No plan, subscription, invoice, payment adapter, tax, renewal, or commission logic was found. | Confirmed absent in inspected code |
| AI | No AI provider, orchestration gateway, tool registry, usage metering, or AI permissions were found. | Confirmed absent in inspected code |
| File storage | No application storage adapter or upload flow was found. Replit App Storage has not been configured or verified. | Not configured in inspected code |
| Repositories | The workspace has no `.git` metadata. GitHub integration did not report a callable `ready` state, and no product source repository was identified. | Blocked |
| Deployment | `.replit` names Autoscale; the API artifact includes production build/run and health-check configuration. The environment currently classifies this project as not deployable. No production deployment was inspected. | Partially verified |
| Runtime | The project snapshot reports the API and component preview workflows running. This confirms development services only, not production readiness. | Development only |
| Existing functionality | No existing completed Growgine/Growdine/BuildOS business functionality was found in the inspected project. | Confirmed for this workspace only |

### What this audit did not establish

- Whether separate Replit projects or repositories exist for Growgine AI, Growdine, or Ashraya BuildOS.
- Whether a PostgreSQL database is provisioned, contains data, or is connected in development or production.
- Whether a production deployment exists, is healthy, or serves customer traffic.
- The current identity provider, user roles, product ownership, API contracts, licensing, or customer migration constraints in the separate products.
- Whether the workspace’s GitHub integration can be made available after an owner reconnects or authorizes it.

These are unknowns, not proof that the systems do not exist.

## 2. Product and module catalogue proposal

The Control Tower should store product and module definitions as registry records, not as repeated hardcoded lists in product pages or authorization checks. Product-specific business workflows remain owned by their operating systems.

| Product | Initial domain boundary | Starting status |
| --- | --- | --- |
| Growgine Ecosystem / Control Tower | Product and module catalogue, partner/customer administration, configuration, access, and ecosystem oversight | New control plane |
| Growgine AI | CRM, lead generation and management, sales pipeline, campaigns, communications, booking, automation, analytics, and AI agents | Existing product claimed by directive; source not available |
| Growdine | Restaurant operations and a separately selectable Pooja/temple services product area | Existing product claimed by directive; source not available |
| Ashraya BuildOS | Construction projects, estimation/BOQ, procurement/materials, sites, labour/contractors, billing, progress, and reporting | Existing product claimed by directive; source not available |
| GrowFinance | Finance and accounting | Future product |
| GrowHR | Human resources and workforce | Future product |
| GrowStock | Inventory and procurement | Future product |
| GrowEdu | Education and campus operations | Future product |
| GrowSpace | Workplace, rooms, AV, and device operations | Future product |
| GrowRetail | Retail commerce and point of sale | Future product |
| GrowJewel | Jewellery-specific retail, valuation, rates, and inventory | Future product |

The initial reusable library should be classified through registry metadata: business/sales, finance, HR/workforce, inventory/procurement, general business, communications, reporting/analytics, AI, hardware integration, and industry extensions. Examples from the directive—CRM, lead management, accounting, attendance, inventory, purchase orders, workflow automation, approvals, reporting, and notifications—are catalogue candidates, not implemented features.

**Boundary rule:** A product may compose reusable capabilities, but an industry-specific module must remain optional. For example, Growdine restaurant operations and Pooja workflows are separately selectable; GrowRetail must not gain jewellery-only calculations unless the jewellery extension is enabled. Growgine AI is not presumed to already include finance, HR, or inventory.

## 3. Existing-versus-proposed functionality matrix

| Capability | Current workspace | Proposed first target | Depends on |
| --- | --- | --- | --- |
| Central Control Tower | Not present | Registry-driven admin workspace | Product/API contract, auth, database |
| Product registry | Not present | Create, edit, version, publish, suspend, retire with audit history | Registry schema and admin permissions |
| Module registry | Not present | Categories, versions, dependencies, compatibility, permissions, entitlements | Registry schema and dependency rules |
| Partner hierarchy | Not present | Parent/child partners with bounded scope and quotas | Tenant boundary model and policy tests |
| Customer/tenant management | Not present | Direct and partner-associated accounts, company/branch support | Auth identity, provisioning transaction |
| White-label branding | Not present | Inherited branding policy and per-account configuration | Domain verification, asset storage, product shell |
| Subscriptions and pricing | Not present | Plan, entitlement, lifecycle, commission and tax model | Commercial decisions and payment adapter |
| Unified business workspace | Not present | Entitlement-driven navigation across enabled products/modules | Product adapters and shared identity |
| AI orchestration | Not present | Provider-neutral gateway with permission-checked module tools | AI integration, tool contracts, consent/audit rules |
| Audit and security | Not present | Append-only administrative audit events, roles, tenant-scoped access | Auth, policy design, retention decisions |
| Analytics | Not present | Aggregates scoped to Super Admin or partner visibility | Reliable subscription/usage events |
| Existing product integrations | Not present | API/event adapters; no cross-app database access | Connected source repositories and reviewed contracts |

## 4. Proposed architecture

### Control plane and business plane

- **Control plane:** Growgine Control Tower owns product/module metadata, partner and tenant relationships, entitlement decisions, commercial configuration, branding rules, and administrative audit records.
- **Business plane:** Growgine AI, Growdine, Ashraya BuildOS, and future products own their workflows and domain data. They consume scoped identity, product configuration, and entitlement decisions through versioned APIs or events.
- **Shared capability registry:** Each module declares its identifier, version, dependencies, compatible products/industries, permissions, tool definitions, navigation metadata, and commercial entitlement key.
- **Integration boundary:** Separate applications communicate through authenticated APIs and versioned events. Do not assume one Replit App can directly access another app’s database.
- **First release boundary:** Build the Control Tower against a single platform database only after development database access is provisioned and verified. Do not merge separate product databases into it.

### Suggested logical component view

```mermaid
flowchart LR
  Admin[Super Admin / Partner Admin] --> CT[Growgine Control Tower]
  CT --> IAM[Identity and policy checks]
  CT --> Registry[Product and module registry]
  CT --> Accounts[Partner and tenant administration]
  CT --> Commercial[Plans and entitlements]
  CT --> Audit[Audit events]
  CT --> PlatformDB[(Platform PostgreSQL)]
  Accounts --> Brand[Brand and domain configuration]
  Commercial --> Runtime[Entitlement decision API]
  Runtime --> GAI[Growgine AI]
  Runtime --> GD[Growdine]
  Runtime --> ABO[Ashraya BuildOS]
  Runtime --> Future[Future operating systems]
  GAI -. versioned APIs/events .- CT
  GD -. versioned APIs/events .- CT
  ABO -. versioned APIs/events .- CT
```

The diagram is a proposed logical architecture, not a description of deployed services.

## 5. Partner hierarchy and isolation

```mermaid
flowchart TD
  SA[Growgine Super Admin]
  SA --> P1[Grey-label Partner]
  P1 --> R1[Permitted Sub-reseller]
  R1 --> C1[White-label Customer]
  P1 --> C2[White-label Customer]
  SA --> C3[Direct Customer]
  C1 --> Company1[Companies and branches]
  C2 --> Company2[Companies and branches]
```

Hierarchy depth should be data-driven, but every request must resolve to an authenticated actor, active tenant, and permitted scope. A child may not read parent-confidential or sibling data. Parent financial visibility must be an explicit entitlement, never an assumed consequence of hierarchy. Quotas and maximum hierarchy depth should be configurable operational safeguards rather than an implication of unlimited infrastructure.

## 6. White-label provisioning flow

```mermaid
sequenceDiagram
  actor Partner
  participant ControlTower
  participant Policy as Entitlement and hierarchy policy
  participant PlatformDB
  participant Identity
  participant Audit
  Partner->>ControlTower: Request customer setup
  ControlTower->>Policy: Validate parent scope, products, modules, pricing
  Policy-->>ControlTower: Allow or reject with reasons
  ControlTower->>PlatformDB: Create tenant, relationship, product/module grants, plan, branding
  ControlTower->>Identity: Invite or provision first administrator
  ControlTower->>Audit: Record actor, scope, decision, and changes
  ControlTower-->>Partner: Provisioning result and onboarding status
```

Provisioning should be transactional or use an explicit, resumable state machine. Partial failures must be visible and recoverable; retries must not create duplicate tenants or subscriptions. Credentials and invitation links must not be written to logs or audit payloads.

## 7. Subscription and entitlement model

### Proposed logical records

- **Product:** stable key, display metadata, industry/category, version, lifecycle status, branding defaults.
- **Module:** stable key, category, version, lifecycle status, compatibility rules, dependency declarations, permissions, navigation and tool metadata.
- **ProductModule:** product-to-module availability and configuration.
- **PartnerGrant:** products/modules a partner may resell, pricing bounds, discount/commission bounds, and child-reseller capability.
- **Account / Tenant:** account ownership, parent partner, status, tenant settings, domain and branding reference.
- **Company / Branch:** optional operational subdivisions with their own scoped grants.
- **Subscription / SubscriptionItem:** account, billing cadence, plan/bundle, product or module entitlement, lifecycle dates, price/tax references, and status.
- **EntitlementGrant:** effective account/module access with source, scope, start/end, and suspension state.
- **AuditEvent:** actor, action, target, tenant scope, decision, timestamp, and safe change summary.

### Core rules

1. Compute effective access from account status, subscription status, purchased grants, partner permissions, and module dependencies.
2. Resolve dependencies before activation; require explicit authorization when a dependency is not covered.
3. Deactivation suspends access and hides navigation, but preserves historical data and supports read-only or reactivation policies.
4. Parent partners can sell only the products/modules and price ranges delegated to them.
5. An expiry/suspension changes effective access according to a configured grace policy; it does not delete customer data.
6. Monetary amounts use explicit currency and tax treatment. Indian GST rules require reviewed invoice requirements and configurable tax rates; do not hardcode a gateway.
7. Billing provider adapters remain replaceable and are not selected until commercial requirements are approved.

## 8. Database and data ownership proposal

Use Replit-managed PostgreSQL for the platform control-plane database once provisioning and environment separation are confirmed. The initial database owns registry, partner/tenant references, plans, entitlements, branding configuration metadata, and audit events. It should not become a shared cross-product dumping ground.

Product-specific business records remain owned by their product services and databases. Control Tower calls secured product APIs or consumes events for status and authorized aggregates; it does not connect directly to a separate app’s database. All platform-owned rows require a tenant/account scope where applicable, with indexes aligned to scope predicates. Transactions should cover provisioning and entitlement changes, with explicit outbox/event handling for work across services.

Before implementation, confirm development/production database provisioning, backup/recovery expectations, migration ownership, retention and export rules, and whether any existing product schema must be integrated or left untouched. No production schema changes are proposed in Phase 0.

## 9. AI orchestration and security proposal

Use a provider-neutral server-side gateway with a registry of available providers/models, routing/fallback policies, usage/cost records, and health signals. Modules register tools with input/output schemas and required permissions. Tool execution goes through a policy layer that checks tenant, company, branch, user role, subscription entitlement, module enablement, and tool permission on every call.

The model must not have unrestricted database access. Only registered tools may retrieve data. Sensitive write actions require explicit confirmation and an audit event. Provider credentials remain in Replit Secrets or managed integrations and never in source control, browser code, logs, or model context. Cross-module answers combine only results the user is authorized to see. If a module is disabled, the assistant reports that the capability is unavailable.

No AI provider is currently integrated in the inspected workspace. Replit AI integrations are a possible first provider path; provider/model selection and data-processing terms remain a product decision.

## 10. Replit deployment and development proposal

### Current state

- API service has development and production commands and a health check at `/api/healthz`.
- Canvas is a development component-preview service, not a customer app.
- `.replit` declares Autoscale, but the project environment currently reports no deployable artifact.
- Development API and preview workflows are reported running.
- There is no repository metadata in the workspace, and the database schema has no application tables.

### Proposed deployment model

1. Keep the Control Tower UI and API as a deliberately defined deployable product boundary; avoid deploying the component canvas as the customer application.
2. Use Replit-managed PostgreSQL, Replit Secrets, and Replit App Storage when the product requires persistent structured data, credentials, or uploaded branding assets.
3. Separate development and production configuration. Run reviewed, controlled migrations before production release.
4. Keep independent operating systems independently deployable where needed; integrate through secured APIs and versioned events rather than shared database access.
5. Validate health/readiness checks, logs, backups, and rollback procedures before the first production release.
6. Decide per workload whether Autoscale or Reserved VM is appropriate using measured load; no workload estimates were supplied.

This is a proposed target. Production deployment configuration, database status, App Storage, and monitoring were not validated as available or active.

## 11. Phased implementation plan

The directive explicitly requires approval of the architecture before incremental implementation. The sequence below preserves that gate.

| Phase | Proposed scope | Exit gate |
| --- | --- | --- |
| 0 — Audit and architecture | This report; connect product repositories; document source ownership, APIs, databases, auth, integrations, and reuse boundaries | Product owners confirm source systems and approve architecture |
| 1 — Control Tower foundation | Super Admin identity and roles; product/module registries; partners/customers; audit trail; first admin screens and APIs | CRUD and authorization tests pass; audit records are complete |
| 2 — Partner and white-label | Partner hierarchy; delegated catalogue/pricing limits; customer provisioning; branding and domain configuration | Tenant isolation, inheritance, retry, and provisioning tests pass |
| 3 — Commercial/entitlements | Plans, product/module grants, billing lifecycle, commissions, tax configuration, provider adapter boundary | Lifecycle, pricing-bound, expiry, and data-retention tests pass |
| 4 — Unified workspace | Entitlement-driven navigation; combined product access; dependency management | Cross-product access and disabled-module behavior pass |
| 5 — AI orchestration | Provider gateway, module tool registry, usage monitoring, confirmation and policy checks | Tool permission and cross-tenant denial tests pass |
| 6 — Product integrations | Integrate Growgine AI, Growdine, and Ashraya BuildOS through reviewed contracts; then add future products | Contract tests, data ownership, and migration plans approved |
| 7 — Marketplace | Product/module catalogue, bundles, add-ons, self-service provisioning | Commercial and provisioning controls pass |
| 8 — Security and release | Broader security, performance, backups/recovery, migrations, deployment, operational runbooks | Release checklist and acceptance suite pass in an isolated test environment |

### Suggested first implementation milestone after approval

Establish the confirmed identity approach and development database first, then deliver a narrow Control Tower slice: product and module registry records, read/write APIs, an authorized Super Admin route, audit events, and a working admin interface. Seed only the product names and module catalogue approved by product owners. Do not add dummy partner/customer revenue or pretend integration data is live.

## 12. Risks, blockers, and decisions

| Risk or dependency | Why it matters | Needed before |
| --- | --- | --- |
| No product repositories connected | Cannot preserve existing features, inspect contracts, or establish reuse matrix for claimed products | Phase 0 completion |
| GitHub integration not callable | Repository inventory and branch workflow cannot be verified | Source audit |
| No identity/auth implementation | Admin access is security-critical; local placeholder authentication would be unsafe | Phase 1 |
| Database provisioning unknown | Schema, migrations, and persistence cannot be safely designed against an unverified environment | Phase 1 |
| Existing product ownership/data boundaries unknown | Integration could duplicate features or expose customer data | Phases 1 and 6 |
| Commercial rules incomplete | Prices, commissions, tax behavior, trial/grace periods, and payment-provider obligations affect schema and UX | Phase 3 |
| Tenant isolation is foundational | Errors could expose partner or customer records across accounts | Before partner/customer operations |
| White-label domains require ownership verification | Unsafe domain claims and branding collisions are possible | Phase 2 |
| AI data and write permissions need policy | Sensitive data exposure or unauthorized changes could result | Phase 5 |
| App currently non-deployable | A product UI/service boundary and deployment readiness work are needed before release | First release |
| Indian privacy/GST details require review | Legal and invoicing behavior cannot be safely inferred from the directive | Before production billing/data processing |
| Scope is very large | Attempting all phases at once increases security and migration risk | All phases |

### Decisions required from product owners

1. Which GitHub repositories and Replit projects correspond to Growgine AI, Growdine, and Ashraya BuildOS, and who can authorize read access?
2. Which product is the authoritative source for user identity today, if any? For the new Control Tower, confirm the intended Replit-managed authentication approach.
3. Is a development Replit PostgreSQL database provisioned, and which product owns each existing database?
4. Which initial catalogue should appear in Phase 1, and are names/IDs already established?
5. Which first external integration is needed for Phase 1, if any? No payment or AI provider should be selected by assumption.
6. What approval and retention rules should apply to support access, audit events, data export/deletion, and customer suspension?

## 13. Testing and acceptance criteria

No product acceptance scenario was executed because the corresponding features do not exist yet. These are proposed verification criteria, not test results.

### Phase 1 acceptance

- Super Admin authentication is enforced for all Control Tower write operations.
- Product/module create, update, publish, suspend, retire, and version history behave according to lifecycle rules.
- Invalid dependency graphs and incompatible product/module combinations are rejected with clear reasons.
- Every privileged change records actor, action, target, scope, timestamp, and safe change summary.
- Unauthenticated and unauthorized requests are rejected; tenant scope is not accepted solely from untrusted client input.

### Partner, tenant, and entitlement acceptance

- A partner can see only its permitted products, customers, and commercial aggregates.
- A sub-reseller cannot exceed its parent’s product, module, hierarchy, or pricing limits.
- A white-label customer receives only selected products/modules and its allowed branding.
- One tenant cannot read or mutate another tenant’s records, including through search, exports, APIs, logs, or AI tools.
- Disabling a module removes feature access without deleting historical data; reactivation restores permitted access.
- Subscription expiry, grace, suspension, cancellation, and reactivation match configured policy.
- Provisioning retries do not create duplicate accounts, subscriptions, or administrator invitations.

### AI and integration acceptance

- AI can call only registered tools enabled for that account and authorized user.
- Tool calls enforce tenant, company, branch, role, and module entitlement checks at execution time.
- Sensitive writes require confirmation and are auditable.
- Cross-module summaries use only authorized tool outputs.
- Product API/event contracts are versioned and have contract tests; no cross-app database access is required.

### Directive scenarios tracked

The directive’s 15 critical scenarios should be tested progressively as their phases become available: partner creation and delegated catalog; white-label provisioning; CRM/WhatsApp-only access; Growdine kiosk-only and full-product access; combined Finance/HR/Inventory workspace; authorized AI aggregation and denied access; tenant isolation; expiry/suspension; historical data retention; inherited branding; and Replit deployment. They are **not yet tested** in the current workspace.

## 14. Current status by requested Phase 0 deliverable

| Requested deliverable | Status |
| --- | --- |
| Complete architecture report | Prepared in this document, with unverified items clearly identified |
| Product and module catalogue | Proposed; product-owner confirmation needed |
| Existing versus proposed functionality matrix | Prepared |
| Partner hierarchy diagram | Prepared as Mermaid |
| White-label provisioning workflow | Prepared as Mermaid |
| Subscription and entitlement model | Proposed |
| Database architecture | Proposed; requires database and ownership confirmation |
| AI orchestration architecture | Proposed; no provider integration exists in inspected code |
| Replit deployment architecture | Proposed; production not verified and current artifact set is not deployable |
| Phased development plan | Prepared with approval gates |
| Risks and dependencies | Prepared |
| Detailed testing and acceptance criteria | Prepared; no feature tests have been run because the features are absent |

## Recommended next step

Connect the source repositories for Growgine AI, Growdine, and Ashraya BuildOS (or identify that any are unavailable), and confirm the authentication and development-database owners. Then update Phase 0 with a verified reuse/integration matrix before starting Phase 1.
