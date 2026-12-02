# Master Requirements Index

## Source of truth

The attached original directive remains the primary requirements source. The small-core-team operating-model extension supplements it; it is not a replacement, restart, or permission to skip previously approved phase gates.

- Original: `attached_assets/Pasted--MASTER-PROJECT-DIRECTIVE-GROWGINE-ECOSYSTEM-UNIFIED-SA_1796101359601.txt`
- Extension: `attached_assets/Pasted--MASTER-PROMPT-EXTENSION-SMALL-CORE-TEAM-OPERATING-MODE_1796103571320.txt`
- Accepted Phase 0 direction: `attached_assets/Pasted-Phase-0-audit-is-reviewed-and-accepted-I-approve-the-pr_1796102307195.txt`

This index preserves the source wording in those files and summarizes how it applies to this workspace. It does not replace the full requirements or make unimplemented capabilities appear complete.

## Current product facts

- **Growgine Control Tower:** Separate ecosystem control-plane application with its Phase 1 foundation, partial Phase 3 entitlement control plane, and partner-scoped Phase 2 onboarding workflow in code. The Phase 2 and Phase 3 schemas are applied in development; authenticated end-to-end acceptance remains pending.
- **Growgine AI:** Existing product. The user designated its current subscription system as source of truth until a reviewed and approved change. Prior Phase 0 repository findings remain historical; the source repository could not be accessed during this Phase 3 implementation. Its product database, identity, and subscription behavior remain independently owned.
- **Ashraya BuildOS:** Existing construction product with public source audited. Its product database, identity, and domain behavior remain independently owned. A source audit does not prove live service/API access.
- **Growdine:** The user reports active development in Claude Code. Its current private GitHub repository and implementation have not been inspected from this workspace, so modules, APIs, database, integrations, and readiness remain unverified. The restaurant/Pooja scope in the original directive remains the product target.
- **Future operating systems:** GrowFinance, GrowHR, GrowStock, GrowEdu, GrowSpace, GrowRetail, and GrowJewel are future extensibility targets, not implemented products in this workspace.

## Non-negotiable requirements

1. Keep the Control Tower control plane separate from product business planes.
2. Keep Replit as required application infrastructure; external APIs are optional integrations, not replacements for Replit.
3. Preserve existing product code/data/identity and do not rebuild product-owned capabilities without evidence and approval.
4. Use approved authenticated APIs or versioned events for cross-product operations; do not share product databases.
5. Make registry and module definitions extensible; do not hardcode duplicated product/module lists across unrelated product applications.
6. Enforce identity, role, product/module entitlement, partner, tenant, company, and branch scope server-side as each domain is introduced.
7. Preserve customer history when access or modules are suspended; do not delete data as a side effect of subscription or hierarchy changes.
8. Keep secrets and customer data outside source control, prompts, logs, and documentation.
9. Gate high-impact financial, privilege, data, production, and AI actions behind explicit authorization and audit.
10. Use incremental phases with appropriate contracts, tests, approvals, and rollback/recovery plans.
11. Treat desired capacity (hundreds of partners, thousands of tenants, higher concurrency) as a target until measured load tests demonstrate it.
12. Distinguish completed, partial, blocked, and not-started work using evidence; never infer completion from a screen, schema, repository size, or seed record.
13. Keep Growgine AI's existing subscription authority unchanged until an approved source-of-truth and adapter decision exists. Do not automate payment or select a provider, price, tax treatment, or billing authority by assumption.

## Original phase sequence and extension overlay

The approved source roadmap remains Phase 0 audit; Phase 1 Control Tower; Phase 2 partner/white-label; Phase 3 subscriptions/entitlements; Phase 4 unified workspace; Phase 5 AI; Phase 6 product integrations; Phase 7 marketplace; Phase 8 security/performance/release. The extension adds priorities—core administration, commercial automation, small-team operations, reliability/scale, and business intelligence—as an overlay, not a reordered replacement. See [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md).

## Current state and traceability

Phase 0 source audit is documented. Phase 1 has a working development foundation but its signed-in acceptance flows remain unverified. Phase 2 Milestone #5 has partner-scoped customer onboarding, inherited catalogue/branding controls, recoverable operations, capacity enforcement, and partner/Super Admin screens in code; its additive schema is applied in development, but authenticated end-to-end acceptance remains pending. Phase 3 has versioned plan/grant schemas, APIs, resolver, admin screens, and unit tests, with its schema applied in development; authenticated database end-to-end verification has not occurred. No production release, live product API adapter/enforcement, cross-product identity federation, product-side tenant provisioning, billing/commercial automation, AI orchestration, or scale validation is claimed.

Every extension section is tracked with phase mapping, status, test evidence, dependencies, and next action in [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md).
