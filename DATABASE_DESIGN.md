# Database Design

## Ownership

The Control Tower's PostgreSQL schema is a separate control-plane database. It stores ecosystem registry and Control Tower administration records; it is not a shared data store for Growgine AI, Ashraya BuildOS, or future products.

Product-owned business data remains in each product's database and is accessed only through approved APIs/events. No product database was migrated or modified during Phase 1.

## Current Control Tower tables

| Table | Purpose |
| --- | --- |
| `control_tower_products` | Product metadata and lifecycle status |
| `control_tower_modules` | Module metadata, dependency/permission labels, lifecycle |
| `control_tower_product_modules` | Product-to-module relationships |
| `control_tower_partners` | Internal partner reference records and optional parent reference |
| `control_tower_customers` | Internal customer reference records and optional partner link |
| `control_tower_roles` | Control Tower role definitions and permission labels |
| `control_tower_memberships` | Clerk user identity mapped to a Control Tower role and status |
| `control_tower_invitations` | Local email/role access invitation records and claim status |
| `control_tower_bootstrap_claims` | One-time initial Super Admin claim state |
| `control_tower_audit_events` | Control Tower actor/action/target/safe summary/event metadata |

This schema does **not** yet model provisioned customer tenants, branches, subscriptions, entitlements, partner product grants, branding/domain configuration, commission ledgers, support tickets, job execution, or cross-product identity mappings.

## Integrity and migration status

- Foreign keys and unique/index constraints protect current registry and membership relationships.
- Application writes that need audit entries use database transactions.
- Module dependency cycles, product references, and partner parent cycles are validated by application routes.
- Audit events are append-only through the application API; direct database authority and retention controls have not been reviewed.
- Development schema setup was performed in the workspace database. Production schema state was not inspected or migrated.

## Future tenant design constraints

Before partner/customer self-service:

1. Define account, tenant, company, branch, parent-partner, and product-scope identifiers.
2. Add tenant-aware indexes and enforce scope on every read/write query.
3. Keep product-native IDs and identity mappings explicit; do not merge product user tables.
4. Make provisioning and entitlement changes idempotent and recoverable, with audit and reconciliation.
5. Define retention, export, deletion, backup, and restore behavior before storing sensitive customer data.

Never use this Control Tower schema to directly query or copy product business tables.
