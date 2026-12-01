# Database Design

## Ownership

The Control Tower's PostgreSQL schema is a separate control-plane database. It stores ecosystem registry and Control Tower administration records; it is not a shared data store for Growgine AI, Ashraya BuildOS, or future products.

Product-owned business data remains in each product's database and is accessed only through approved APIs/events. The Phase 3 work adds no subscription, invoice, payment, tax, or product-business tables.

## Current Control Tower tables

| Table | Purpose |
| --- | --- |
| `control_tower_products` | Product metadata and lifecycle status |
| `control_tower_modules` | Module metadata, dependency/permission labels, lifecycle |
| `control_tower_submodules` | Submodule metadata, parent module, dependencies, lifecycle |
| `control_tower_product_modules` | Product-to-module relationships |
| `control_tower_partners` | Internal partner reference records, optional parent reference, and partner tier |
| `control_tower_customers` | Internal customer reference records, optional partner link, and customer type |
| `control_tower_roles` | Control Tower role definitions and permission labels |
| `control_tower_memberships` | Clerk user identity mapped to a Control Tower role and status |
| `control_tower_invitations` | Local email/role access invitation records and claim status |
| `control_tower_bootstrap_claims` | One-time initial Super Admin claim state |
| `control_tower_audit_events` | Control Tower actor/action/target/safe summary/event metadata |
| `control_tower_plans` | Non-commercial plan definitions; no price or billing fields |
| `control_tower_plan_versions` | Immutable version snapshots with limits and eligibility allowlists |
| `control_tower_plan_items` | Product/module/submodule capabilities and included feature keys |
| `control_tower_entitlement_grants` | Account-scoped, version-pinned, time-bounded access grants |
| `control_tower_entitlement_events` | Append-only grant history with before/after state and actor/reason |

This schema still does **not** model provisioned customer tenants, branches, subscriptions, invoices, payments, tax, partner commissions, branding/domain configuration, support tickets, job execution, or cross-product identity mappings.

## Entitlement model

- Plan versions are immutable after creation. Approval only permits new entitlement grants; it does not publish a product offer or activate billing.
- Grants point to a specific approved plan version. Retiring a version prevents new grants; it does not mutate grants already pinned to it.
- Grants support direct or plan-based product/module/submodule scope, partner/customer scope, start/expiry times, status, reason, actor, idempotency, and optimistic version checks.
- Customer/partner target scope is exclusive. Deletion is not exposed. Grant lifecycle changes create append-only events and audit records.
- Plan limits and named usage limits are returned by the resolver. The Control Tower enforces partner customer-count limits; user, branch, and product usage limits require product adapters before they can be enforced against product-owned data.
- Tier/customer-type eligibility is checked when creating a grant. The resulting grant remains pinned if those mutable account attributes later change, avoiding silent access changes.
- Expiry is enforced by the resolver from timestamps. The first grant-list or resolution read after the expiry boundary marks the grant expired and writes an append-only event/audit record; no background expiry worker is implemented.
- Partner-issued customer grants fail closed: scoped partner identity and authorization are not implemented.
- The resolver is only a Control Tower decision endpoint. Growgine AI and Ashraya BuildOS product APIs/tools do not yet call it.

## Integrity and migration status

- Foreign keys and unique/index constraints protect current registry and membership relationships.
- Application writes that need audit entries use database transactions.
- Module and submodule dependency cycles, product references, and partner parent cycles are validated by application routes.
- Audit events are append-only through the application API; direct database authority and retention controls have not been reviewed.
- The versioned Phase 3 schema has not been reconciled with the current development schema. An earlier draft push created `control_tower_plans`, `control_tower_plan_entitlements`, and `control_tower_access_grants`; their row counts were zero when checked on December 1, 2026. The merged implementation uses the versioned plan/grant/event tables below. Review any table/column rename or removal before the next development push. No production schema was inspected or changed.

### Proposed development schema impact

Use the existing versioned schema: `control_tower_submodules`, `control_tower_plans`, `control_tower_plan_versions`, `control_tower_plan_items`, `control_tower_entitlement_grants`, and `control_tower_entitlement_events`. Add or reconcile indexes, foreign keys, uniqueness checks, and scope checks as required. The draft tables currently in development were empty at last inspection; do not assume a rename/drop is safe without reviewing the schema diff. No production migration is included.

## Future tenant design constraints

Before partner/customer self-service:

1. Define account, tenant, company, branch, parent-partner, and product-scope identifiers.
2. Add tenant-aware indexes and enforce scope on every read/write query.
3. Keep product-native IDs and identity mappings explicit; do not merge product user tables.
4. Make provisioning and entitlement changes idempotent and recoverable, with audit and reconciliation.
5. Define retention, export, deletion, backup, and restore behavior before storing sensitive customer data.

Never use this Control Tower schema to directly query or copy product business tables.
