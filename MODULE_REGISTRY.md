# Product and Module Registry

This document distinguishes verified seed definitions from complete product capabilities. The registry is a Control Tower metadata catalogue; it is not an entitlement engine and does not synchronize with product applications.

## Seeded products

| Product | Registry state | Source status | Boundary |
| --- | --- | --- | --- |
| Growgine AI | Registered | Public repository source audited | Existing CRM, growth, marketing, communications, automation and AI domains remain product-owned. No live Control Tower integration is claimed. |
| Ashraya BuildOS | Registered | Public repository source audited | Existing construction, project, procurement, site, workforce and vendor/client workflows remain product-owned. No live Control Tower integration is claimed. |
| Growdine | Planned | User confirmed its private repository is empty and the application is not built | No module definitions, APIs, integration, subscription behavior, or readiness are represented. |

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

Current gaps against the master requirements include submodule records, backward-compatible release/version history, product configuration, API/event definitions per module, navigation/UI metadata, AI tool schemas, entitlement grants, compatibility rules, and module-specific acceptance tests.

## Lifecycle and ownership rules

- Keep industry-specific workflows in their product. Shared-looking features are not extracted unless semantics and ownership match and the product owners approve.
- Treat source repository metadata as a reference, not permission to call the product or access its database.
- Use HTTPS for product source links; never store integration credentials in registry fields.
- A future module activation must validate product availability, dependencies, account entitlements, and API-side permissions. The current registry does not perform this check.
- Update [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) when registry capabilities change.

## Source references

Repository-level comparison and limitations are documented in [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md). The source prompts in `attached_assets/` remain the full requirements authority.
