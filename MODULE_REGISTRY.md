# Product and Module Registry

This document distinguishes verified seed definitions from complete product capabilities. The registry is a Control Tower metadata catalogue and entitlement authority for Control Tower decisions; it does not synchronize with or enforce access inside product applications.

## Seeded products

| Product | Registry state | Source status | Boundary |
| --- | --- | --- | --- |
| Growgine AI | Registered | Public repository source audited | Existing CRM, growth, marketing, communications, automation and AI domains remain product-owned. No live Control Tower integration is claimed. |
| Ashraya BuildOS | Registered | Public repository source audited | Existing construction, project, procurement, site, workforce and vendor/client workflows remain product-owned. No live Control Tower integration is claimed. |
| Growdine | In development externally | User reports active development in Claude Code; repository contents are not accessible from this workspace yet | Do not infer module definitions, APIs, integration, subscription behavior, or readiness until the source is inspected. |

The seed definitions are inserted through the Control Tower's initial authenticated seed path; this does not prove a live product connection.

## Phase 1 module seed definitions

| Product | Seeded module labels |
| --- | --- |
| Growgine AI | CRM; lead management; sales pipeline; campaigns/marketing automation; WhatsApp automation; Genie AI |
| Ashraya BuildOS | Projects/BOQ; procurement/materials; site operations; workforce/payroll; vendor/client operations |
| Growdine | None |

These are initial registry definitions only, not a complete audited module inventory or verified entitlement map. Do not infer subscription availability or feature access from their presence.

## Registry fields available today

Products: stable key, display name, description, category, industry, domain, version, source URL, lifecycle status, timestamps, and module associations.

Modules: stable key, display name, description, category, version, lifecycle status, dependency keys, permission labels, timestamps, and product associations.

Submodules: stable key/name, parent module, dependency keys, lifecycle status, and timestamps.

Plan versions can select product-, module-, or submodule-level capabilities, included feature keys, user/branch/customer limits, named numeric usage limits, partner-tier allowlists, and customer-type allowlists. Versions are immutable; approval permits new grants only. Grant records pin to a specific version and include scope, source, start/expiry, lifecycle status, actor/reason, idempotency key, and versioned transition history.

Remaining gaps against the master requirements include backward-compatible product release/version history, product configuration, API/event definitions per module, navigation/UI metadata, AI tool schemas, compatibility rules, product-side entitlement adapters, a background expiry worker, authenticated partner acceptance testing, and module-specific acceptance tests. Partner onboarding records remain in the Control Tower and do not provision product-side tenants or access.

## Lifecycle and ownership rules

- Keep industry-specific workflows in their product. Shared-looking features are not extracted unless semantics and ownership match and the product owners approve.
- Treat source repository metadata as a reference, not permission to call the product or access its database.
- Use HTTPS for product source links; never store integration credentials in registry fields.
- Plan approval validates that referenced products/modules/submodules are registered and required module/submodule dependencies are included. The entitlement resolver also checks account status, effective time/status, scope, and dependencies.
- Plan approval is not a pricing, public-sale, or billing action. No price, subscription, invoice, tax, or payment-provider fields are present.
- Tier/customer-type eligibility is checked when a grant is created and pinned to that grant; later edits to mutable account labels do not silently revoke an existing grant.
- Product APIs and AI tools do not yet call the Control Tower resolver. Do not represent a Control Tower decision as enforcement inside a product application.
- Update [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) when registry capabilities change.

## Source references

Repository-level comparison and limitations are documented in [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md). The source prompts in `attached_assets/` remain the full requirements authority.
