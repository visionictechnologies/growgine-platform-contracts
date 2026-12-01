# Growgine Ecosystem — Phase 0 Audit and Proposed Plan

**Status:** Phase 0 audit complete; Phase 1 Control Tower foundation implemented, acceptance verification pending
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
| Growgine AI | CRM, lead generation and management, sales pipeline, campaigns, communications, booking, automation, analytics, and AI agents | Existing product; public source audited |
| Growdine | Restaurant operations and a separately selectable Pooja/temple services product area | Planned product; user confirmed its application has not been created |
| Ashraya BuildOS | Construction projects, estimation/BOQ, procurement/materials, sites, labour/contractors, billing, progress, and reporting | Existing product; public source audited |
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

Phase 1 has started: a standalone Control Tower artifact, managed sign-in foundation, development database schema, and generated registry API contract are in place. Complete the server-backed registry and access workflows, then verify them in the running preview. Growdine remains planned and is not an integration blocker.

---

## Repository audit addendum — December 1, 2026

This addendum updates the initial workspace-only findings above. It is based on read-only inspection of the supplied repository URLs and checked-out default branches. No application code, production configuration, database, or live provider account was changed or queried.

### Repository access and audit limits

| Product | Repository | Access result | Audit status |
| --- | --- | --- | --- |
| Growgine AI | [Growgine-AI-Powered-Business-OS](https://github.com/visionictechnologies/Growgine-AI-Powered-Business-OS) | Public Git source was readable on `main`. | Source audit completed; live deployment, database, and configured integrations not verified. |
| Growdine | [growdine](https://github.com/visionictechnologies/growdine) | The user confirmed this private repository is empty and the Growdine application has not been created yet. | No implementation exists to audit; treat Growdine as a planned future product, not an integration blocker. |
| Ashraya BuildOS | [Ashraya-Construction-Operating-System](https://github.com/visionictechnologies/Ashraya-Construction-Operating-System) | Public Git source was readable on `main`. | Source audit completed; live deployment, database, and configured integrations not verified. |

The GitHub integration itself still does not report a callable `ready` state. Public repository reads were possible without it; the user confirmed the private Growdine repository is empty and its application is not yet built. No credential values were read, copied, or committed. Only environment-variable names referenced in source/configuration were inspected. No product test suite was run as part of this architecture-only audit.

### 15. Existing application architecture comparison

| Concern | Growgine AI | Ashraya BuildOS | Ecosystem implication |
| --- | --- | --- | --- |
| Workspace shape | PNPM monorepo; React/Vite TypeScript `socialos` app, Express API, shared API contract/client libraries, Drizzle/PostgreSQL library | PNPM monorepo; React/Vite ACOS app, Express API, shared API contract/client libraries, Drizzle/PostgreSQL library | Both already use a similar modular-monolith/Replit workspace pattern. Keep their service/database ownership separate initially. |
| API | Express 5 with OpenAPI/Orval-generated client and Zod types; extensive CRM, campaign, integration, AI, admin, and subscription routes | Express 5 with OpenAPI/Orval-generated client and Zod types; organization/access, construction, workforce, procurement, vendor, client-portal, and reporting routes | Prefer versioned API/event adapters over direct database sharing or merging the repositories. |
| Data model | PostgreSQL/Drizzle schemas for users, brands/companies, CRM, campaigns, social accounts, WhatsApp, audit, AI provider configuration/usage, subscriptions, notifications, and related integrations | PostgreSQL/Drizzle schemas for organizations, org units, users/memberships/roles/permissions, projects, documents, BOQ, inventory, planning/progress, site operations, workforce/payroll, procurement, vendors, invoices, and audit | Maintain product-owned data. Map stable external account and record IDs in the Control Tower; do not copy business tables into a shared database. |
| Identity and permissions | PostgreSQL-backed Express sessions; company/brand membership and company-scoped permission checks and ownership guards | Clerk-based identity with invitation-gated account activation; ACOS database roles and organization, org-unit, and project access grants | There is no existing common identity contract. Do not merge users or replace either identity system during Phase 1. Decide a future identity federation/mapping strategy separately. |
| Multi-tenancy | Company/brand scope is present in business records and authorization; repository guidance requires company isolation and PostgreSQL ownership guards | Organization, branch/org-unit, project, role, and permission scope are present in access-control records and business APIs | These are product-level tenant boundaries, not a reseller/white-label hierarchy. Preserve each boundary and test it at every adapter. |
| AI and agents | Provider manager/adapters support OpenAI, Anthropic, and Google Gemini identifiers; includes model/usage configuration, Genie/knowledge features, CRM AI, automation, MCP/tool surfaces, and entitlement checks | No OpenAI, Anthropic, or Gemini provider implementation was found in the inspected application/API/data-schema source. | Treat Growgine as the initial provider/runtime owner. Add BuildOS capabilities only through separately permissioned tools after its data-access contract is approved. |
| External integrations found in source | Meta, WhatsApp, LinkedIn, Google Ads/Business Profile/lead intake, YouTube, IndiaMART, and Resend-related code paths/configuration | Clerk auth, Google Cloud Storage client used by a private-object adapter, and an S3-compatible backup dependency/configuration reference | Code presence is not proof of live credentials or operational health. Confirm and test each connector with product owners before integrating. Review BuildOS’s optional offsite backup dependency against the Replit-native infrastructure requirement. |
| Subscription/billing | Internal subscription plans, versioned plans and entitlements, company subscriptions, reminders, and audit events are implemented. Product guidance says Growgine’s PostgreSQL is authoritative and subscription activation is manually administered; payment gateways are deferred. | Client/project billing and invoices are present; no SaaS product subscription/partner commission engine was found in the inspected scope. | Preserve Growgine’s subscription authority for current Growgine customers. Do not reinterpret BuildOS client invoices as SaaS subscriptions. |
| Release and test posture | Replit deployment metadata and extensive unit/route/database-check scripts exist; deployment and live checks were not run here. | Replit deployment metadata and staged architecture/operations documentation exist; README describes staged development and explicitly says not to treat the current preview as a customer-ready ERP. | Source maturity differs by domain and milestone. Require product-specific readiness evidence; do not infer production readiness from repository size or presence of tests. |

The repositories both contain substantial product code, but their own documentation describes staged development and remaining readiness gates. This audit establishes architectural inventory only; it does not certify either product as production-ready.

### Environment-variable requirements observed (names only)

The following names are referenced by application/configuration code. Their presence in code does not confirm that a value is configured in any Replit environment. No variable values or credentials were read.

| Product | Required/core and optional integration variable names observed |
| --- | --- |
| Growgine AI | Core: `DATABASE_URL`, `SESSION_SECRET`, `PORT`, `NODE_ENV`. Provider/integration examples: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `META_APP_ID`, `META_APP_SECRET`, `META_TOKEN_ENCRYPTION_KEY`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `WHATSAPP_META_APP_ID`, `WHATSAPP_META_APP_SECRET`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`. Storage and feature controls include `PRIVATE_OBJECT_DIR`, `PUBLIC_OBJECT_SEARCH_PATHS`, provider enablement flags, and outbound-safety flags. |
| Ashraya BuildOS | Core: `DATABASE_URL`, `PORT`, `NODE_ENV`, `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PROXY_URL`. App/storage references include `ACOS_PUBLIC_URL`, `ACOS_FIRST_ADMIN_EMAIL`, `PRIVATE_OBJECT_DIR`, and `ACOS_BACKUP_R2_*` configuration names. |
| Growdine | No application exists yet; environment requirements will be defined with its future implementation. |

Treat all integration variables as secrets or sensitive configuration when applicable. Provision them only through Replit Secrets or the relevant managed integration; never place values in source, reports, or GitHub. BuildOS’s R2-prefixed backup settings need an owner decision about whether that backup path is optional and compatible with the Replit-native infrastructure requirement.

### 16. Reuse and integration matrix

| Capability | Keep product-specific | Reuse candidate | Integration approach | Universal AI treatment |
| --- | --- | --- | --- | --- |
| Growgine CRM, leads, campaigns, marketing, social publishing, WhatsApp, Genie, and company automation | Yes; this is Growgine’s operating-system domain | Stable API patterns, audit/approval conventions, provider-adapter patterns may inform shared contracts | Expose only approved, versioned business APIs/events; do not move Growgine data into Control Tower | Keep Growgine’s provider manager and tool policy as the first adapter target; do not replace its provider configuration |
| BuildOS projects, estimation/BOQ, procurement, materials, site operations, workforce/payroll, vendor/client workflows, and construction reporting | Yes; these are construction vertical workflows | Potentially approvals, notifications, audit-event conventions, secure document-storage interfaces, and role-policy concepts after semantic review | Expose construction operations through its existing API; retain organization/project ownership | No AI provider implementation found; add narrowly scoped tools only after owner approval and permission tests |
| Growdine restaurant operations and Pooja/temple services | Planned future product; no application source or implementation exists yet | Define only after product scope and requirements are supplied | None until an API exists | Future adapter/tool registration after implementation and authorization |
| Identity and membership | Keep existing identity and membership stores in their products for now | A shared external identity/account-mapping contract may be designed; do not extract a common user database in Phase 1 | Signed identity assertions or scoped API mappings only, after auth design approval | AI must consume the product’s resolved actor and grants; never infer access from email alone |
| CRM/customer/contact records | Keep distinct domain records and source-of-truth ownership | Common contact exchange schema may be appropriate for selected fields | Explicit field mapping, consent rules, and source IDs via APIs/events | Tools query the owning product and enforce its company/org/project permissions |
| Audit, approval, notifications, and workflows | Keep product event stores and product-specific state transitions | Common event envelope, correlation IDs, actor/scope metadata, and notification delivery contract | Versioned events; retain local audit evidence and product-specific retention | AI writes remain confirmation-gated and produce auditable product events |
| Subscriptions and entitlements | Preserve Growgine’s current company subscription and plan-entitlement authority | Control Tower can maintain cross-product commercial catalogue and partner grants; effective access needs a product adapter per OS | Control Tower asks each product’s authoritative entitlement service; reconciliation is explicit and observable | AI checks effective product/module entitlement before discovering or executing a tool |
| Storage and documents | Keep private files owned by the product that created them | A storage-provider interface and access metadata conventions may be reusable | Short-lived, authorized API access; never share raw storage credentials or public object paths | AI receives only authorized document references or extracted content, not unrestricted storage access |

Potential overlaps—company/org membership, contacts/CRM, approvals, audit, notifications, analytics, and document handling—are not automatically duplicate implementations. Their meaning and ownership differ. Extract a shared module only after stable contracts and a product-owner-approved data/permission boundary. Growdine adds no current implementation to compare.

### 17. Product integration strategy

1. Keep Growgine AI, Growdine, and Ashraya BuildOS as separate business-plane products with their existing product APIs and data stores.
2. Build the Control Tower as a separate control-plane application and database. It owns registry metadata, partner hierarchy, cross-product grants, configuration references, and its own administrative audit—not product business records.
3. Add one adapter per product. Each adapter maps Control Tower account/product/module grants to the product’s native company or organization scope and reports status through documented, versioned contracts.
4. Use authenticated APIs for reads/actions and versioned events for lifecycle changes. Define idempotency, retries, reconciliation, correlation IDs, and schema versioning before automated provisioning.
5. Resolve identity as an explicit cross-product mapping. Growgine’s PostgreSQL-backed session/permission model and BuildOS’s Clerk identity plus ACOS permissions are not interchangeable. Keep existing logins working until a reviewed federation plan and migration test exist.
6. Integrate AI through Growgine’s current provider manager and registered tools first. Do not add direct database access for the model or silently give an account access to a product it has not enabled.
7. Record Growdine as planned and unimplemented. Defer its modules, database, APIs, integrations, and adapter until its application requirements are defined.

### 18. Database migration and module extraction strategy

**Database migration:** No consolidation or production migration is recommended. Each product remains the source of truth for its current domain data. Phase 1 should create only a new Control Tower development schema for registry and platform administration, after its database is provisioned and verified. Later cross-product onboarding should add stable external IDs and adapter/outbox records; use additive, reviewed, reversible steps, dry-run mappings, idempotent synchronization, row-count/reconciliation checks, and rollback plans. Never use a control-plane migration to alter the product-owned Growgine or BuildOS databases. No live database was inspected during this audit.

**Module extraction:** Do not copy existing CRM, identity, subscriptions, AI provider logic, construction workflows, or storage records into a shared library now. First define ownership and API/event contracts. A horizontal capability is eligible for extraction only if at least two products share the same business semantics and lifecycle—not just similar table names. Keep ACOS construction flows vertical. Keep Growgine sales/marketing/Genie flows in Growgine. Define Growdine modules only after its product scope is supplied. Start with adapters and shared contract types; extract implementation only after parity tests and product-owner approval.

### 19. Super Admin, hierarchy, subscriptions, and AI target

- **Super Admin:** a separate control-plane app/API with its own privileged identity, product/module registry, partner/customer records, global configuration, and append-only audit history. It communicates with products through adapters and has no direct credentials for product databases.
- **Partner and white-label:** a new Control Tower-owned parent-child hierarchy with explicit delegated catalogue, pricing, branding, domain, and support-access grants. Existing company/org scopes remain the child products’ isolation boundary. Neither audited repository supplied a verified reseller or white-label engine.
- **Subscriptions and entitlements:** preserve Growgine’s existing internal subscription authority. The Control Tower may define cross-product offerings and partner eligibility, but each product must confirm effective access through its own adapter until an approved migration transfers authority. BuildOS project/client billing remains a separate business function. Payment gateways remain undecided.
- **AI orchestration:** route through a provider-neutral facade that calls Growgine’s current provider manager for supported models. Normalize tool definitions and usage/audit reporting at the facade, but preserve provider keys and existing model settings in Growgine. Enforce user, company/organization, branch/project, module, and tool policies at the source API for every operation. BuildOS has no AI provider implementation identified; Growdine has no application implementation yet.
- **GitHub and Claude Code:** keep the product repositories independently versioned. Create a separate repository for the Control Tower only when approved. Use branch/PR-based work in each repository and versioned API/event specifications as the integration contract; do not merge product source trees simply to share a workspace.
- **Replit-native infrastructure:** the audited projects use Replit workspaces, PostgreSQL/Drizzle, and Replit deployment metadata. BuildOS also contains an S3-compatible backup dependency/configuration reference; determine whether it is optional offsite backup and obtain explicit approval or replace it with a Replit-native approach before treating the ecosystem infrastructure requirement as satisfied.

### 20. Phase 1 implementation plan — approved in principle

Growdine's empty repository is not an audit blocker. The plan uses the two existing products as its integration context and registers Growdine as a planned product only.

1. Use a separate Control Tower identity and privileged role bootstrap; use the workspace's Replit-managed development PostgreSQL database.
2. Create a standalone Control Tower app/API and a separate platform database; do not alter the three product repositories or databases.
3. Implement the initial registry for product/module metadata, versions, dependencies, and lifecycle status, with generated API contracts.
4. Add Super Admin roles, server-side authorization, tenant-aware platform records, and append-only audit events before management writes are exposed.
5. Seed verified Growgine AI and Ashraya BuildOS metadata; register Growdine as planned with no invented modules or integrations.
6. Add read-only adapter health/contract surfaces for the audited products where an owner-approved API exists. No automated provisioning or entitlement writes until contracts and access are approved.
7. Validate registry CRUD, dependency rules, admin authorization, audit completeness, tenant-isolation denial, API contract generation, migration safety, and desktop/mobile UI behavior in development.
8. Do not publish, migrate production, change product deployments, or perform live external provider actions under this Phase 1 draft.

### Remaining product implementation boundary

Growdine is not part of the current repository audit or Phase 1 integration work because its app has not been created. Its frontend/backend, database, identity, modules, integrations, and subscription behavior are future requirements, not unknown existing functionality. Add those details only when its product scope is defined.

### Phase 1 implementation status — December 1, 2026 (reconciled)

The Control Tower web artifact, Clerk sign-in foundation, development schema, initial role/product/module registry seed path, generated API contracts, server-backed registry/access routes, verified-email Super Admin bootstrap, role/member controls, and audit-event writes are implemented in the development workspace.

Workspace build and typechecks passed. The public sign-in/sign-up routes rendered; `/api/healthz` returned HTTP 200; unauthenticated Control Tower overview, partner, and customer requests returned HTTP 401. The preview browser was not signed in, so initial-admin claim, authenticated dashboard, CRUD, invitation-claim, role-specific UI/API behavior, and audit completeness have not been verified end to end.

The approved Phase 1 plan also calls for read-only adapter health/contract surfaces where owners have approved APIs. No live product adapters are implemented or claimed. Their contract/access prerequisites remain outstanding. Growgine AI and Ashraya BuildOS remain independent products; their repository source audits do not establish live service, database, or production status. Growdine remains planned because the user confirmed that its private repository is empty and the application does not exist.

No product repository, product database, production database, or production deployment was changed in this work.

### Small-core-team operating model extension — December 1, 2026

The new operating-model extension is retained as an additional requirements source; it does not replace the original directive or restart Phase 1. Canonical documentation and a section-by-section implementation/test/status matrix are linked from `README.md`. The original phase sequence remains in `IMPLEMENTATION_ROADMAP.md`, with the extension's five priorities mapped as an overlay.

See:

- `MASTER_ARCHITECTURE.md` for system and product boundaries.
- `MASTER_REQUIREMENTS.md` for the original/extension source hierarchy and non-negotiable requirements.
- `SMALL_CORE_TEAM_OPERATING_MODEL.md` for roles, approval rules, and automation goals.
- `IMPLEMENTATION_TRACEABILITY.md` for evidence, blockers, and next actions for each extension section.
- `IMPLEMENTATION_ROADMAP.md` for original phase gates and current status.
