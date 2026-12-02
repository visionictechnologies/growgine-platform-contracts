# Growgine Cross-Product Platform Contract

**Status:** Owner-directed target architecture; product-specific implementation
and live integrations must be verified independently.

## 1. Purpose

Growgine Nexus (the Control Tower in this Replit workspace) is the ecosystem
control plane. It administers the product catalog, partner relationships,
branding policies, customer references, and authorized product/module access.
It does not become a shared business database for the products it governs.

The product systems remain independent business planes:

- **Growdine** — restaurant operating system, including selectable capabilities
  such as POS, kiosk, table management, inventory, and approved food-delivery
  integrations.
- **Growgine AI** — business operating system, including selectable capabilities
  such as CRM and WhatsApp automation.
- **Ashraya BuildOS** — construction operating system.
- **Future systems** — HR, Finance, Inventory, Jewelry, and other products when
  their owners define and implement them.

Growdine is reported to be under active development in Claude Code, but its
current repository and implementation have not been inspected from this
workspace. Do not treat example modules in this document as proof that they
exist in a product.

## 2. Core entities and boundaries

Keep these concepts distinct even if a user-facing screen calls them
"accounts":

- **Product:** an independently operated application and business plane.
- **Module:** a product capability that can be granted and operated independently.
- **Submodule:** a narrower capability inside a module, with explicit parent and
  dependency rules.
- **Partner:** a reseller/distributor organization in the gray-label hierarchy.
  It may manage approved downstream partners and customer tenants within its
  delegated scope and limits.
- **Customer tenant:** the business workspace that owns its product data,
  members, and operational records.
- **Branding profile:** approved white-label presentation settings. Branding
  does not create an identity, tenant boundary, or entitlement by itself.
- **Entitlement:** a versioned authorization decision for a customer tenant to
  use a product, module, or submodule.

A partner can serve many customer tenants. A tenant can have a branding profile.
Do not treat a partner, tenant, and branding profile as the same record. A
partner may create or manage downstream accounts only when the relevant role,
hierarchy, status, and capacity policy allow it.

## 3. Nexus and product authority

### Nexus owns

- Stable product, module, and submodule identifiers and their published
  descriptions/dependencies.
- Partner hierarchy, partner-scoped access, and approved branding policies.
- Customer references needed for administration, without becoming the owner of
  product business records.
- Versioned plan/entitlement decisions, their lifecycle, and control-plane audit
  history.
- Approved, versioned product API and event contracts.

### Each product owns

- Its business data, domain workflows, tenant membership rules, and local
  operational history.
- Its product API and server-side enforcement of product/module permissions.
- Its integration behavior and product-specific identity mapping, subject to an
  owner-approved contract.

Never connect product databases directly to Nexus or to one another. Cross-system
work must use authenticated, versioned APIs or events with tenant mapping,
authorization, idempotency, audit, and reconciliation.

## 4. Product, module, and submodule access

Access is deny-by-default and enforced on the server. Hiding a menu or button is
not security.

- A **product grant** allows the complete, explicitly defined product package
  for a particular product version. The product must document which modules that
  package includes.
- A **module grant** allows only that module and its declared required
  dependencies. It must not implicitly grant sibling modules.
- A **submodule grant** allows only that submodule plus whatever parent/module
  permissions are technically required to operate it. Those requirements must
  be declared and tested; they must not silently widen access to unrelated
  capabilities.
- A tenant may hold more than one grant. Effective access is the intersection of
  active grants, product registration, module dependencies, account lifecycle,
  tenant scope, partner policy, and any approved limits.
- Grants need stable identifiers, a version, issuer, target tenant, scope,
  effective dates, lifecycle status, and an audit trail. Expired, suspended,
  revoked, or dependency-incomplete grants fail closed.
- Plans may express customer counts, usage limits, or included modules. Prices,
  billing, payment providers, commissions, tax rules, and subscription authority
  are separate decisions; do not invent or automate them from a budget request.

The same checks apply to user interfaces, API endpoints, background jobs,
exports, webhooks, integrations, and AI tools. Every request must be scoped to
the authenticated identity and the target tenant. Parent-partner authority
applies only to the partner's permitted descendant network.

## 5. Complete, independently grantable modules

Treat each module as a complete vertical slice, not as a navigation label. A
module is not ready to sell or grant until its required parts work together:

1. User-facing screens and accessible interaction states.
2. Product-owned API and domain logic.
3. Data model, safe development migration, and tenant-isolation rules.
4. Server-side role, tenant, product, module, and dependency enforcement.
5. Required integrations and their failure/retry behavior.
6. Audit events, idempotency, and lifecycle behavior.
7. Unit, API, tenant-boundary, and end-to-end acceptance tests.
8. Documentation describing dependencies, limits, and operational ownership.

Suspending a module must stop new use without deleting customer data or erasing
history. Re-enabling it must follow the documented grant and dependency checks.

## 6. Gray-label partners and white-label behavior

Model reseller relationships as a bounded hierarchy. Enforce partner status,
ancestor policy, delegated catalog, customer limits, and access scope in the
server. A child partner may not expand a product/module catalog or branding
capability beyond the intersection allowed by its ancestors.

White-label behavior is a policy-controlled presentation layer—such as approved
name, logo, colors, or domain request. It must not bypass product authorization,
tenant isolation, legal consent, or domain verification. Custom-domain
activation requires an approved flow; a stored request is not an active domain.

Account creation and provisioning must be idempotent, auditable, and
recoverable. Keep new customers inactive until required access, configuration,
integration, and human approval checks have passed. A failed step must surface a
reason and a safe retry path; a retry must not duplicate tenants or overwrite
existing customer data.

## 7. AI and voice agents

Voice and text agents use the same server-side permission model as the product
module they serve.

- Define an agent profile, approved tools, knowledge sources, and product/module
  scope. Each tool has an explicit permission and tenant boundary.
- Filter retrieval by the signed-in user, customer tenant, product, and granted
  module before content reaches the model.
- Do not give a model unrestricted SQL, database credentials, or broad
  application credentials. The model proposes actions; application services
  authorize and execute them.
- Require confirmation for material or irreversible actions and record
  actor, scope, tool, outcome, and correlation ID in the appropriate audit log.
- Store provider and per-tenant integration keys in server-side secret storage,
  separated by environment and least privilege. Support rotation and revocation.
  Never commit keys or request them in prompts, logs, or repository files.
- Treat "AI agent TKI" as an undefined product term until the owner specifies
  what TKI means. Do not invent its expansion or data model.

## 8. External integrations

Integrations such as food-delivery platforms, WhatsApp, payment systems, or AI
providers require an owner-approved contract, supported authentication method,
scopes, development/test environment, webhook verification, rate-limit handling,
idempotency, failure behavior, and reconciliation plan. A mention of a provider
or an API key is not proof that an integration is approved or working.

Keep secrets out of GitHub and Claude prompts. Use the platform's secret storage
or an approved provider integration; never put production credentials in local
`.env` files that may be committed.

## 9. Stable contracts and change management

- Use stable, namespaced product/module/submodule keys. Do not reuse an ID for a
  different capability.
- Version APIs, events, and entitlement semantics. Prefer additive,
  backward-compatible changes. For breaking changes, document compatibility
  windows, migration steps, and rollback behavior.
- Keep product repositories independent. Shared contracts are consumed as a
  versioned dependency or submodule, not by merging every product into Nexus.
- Inspect existing code and data before implementation. Mark requirements as
  implemented only after the relevant API, UI, database, and tests pass.
- Develop on a feature branch, review diffs, run checks, and use pull requests.
  Do not push directly to a protected main branch unless repository policy
  explicitly allows it.
- Development schema changes must be additive or have an approved migration
  plan. Production schema, deployments, customer communications, payments,
  domains, and privilege changes require explicit approval.

## 10. Open owner decisions

Do not guess the answers to these decisions:

- Exact gray-label, sub-reseller, and white-label commercial/legal meaning.
- Whether customer identity is shared across products or mapped per product.
- Product/module grant versioning, limits, expiry, and revocation semantics.
- Which Nexus APIs/events products may call and how they authenticate.
- Approved AI providers, tenant-key custody, retention, and action-confirmation
  rules.
- The expansion and meaning of "AI agent TKI."
- External integration providers, pricing, billing authority, and production
  rollout policy.

