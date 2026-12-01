# Master Requirements Index

## Source of truth

The attached original directive remains the primary requirements source. The small-core-team operating-model extension supplements it; it is not a replacement, restart, or permission to skip previously approved phase gates.

- Original: `attached_assets/Pasted--MASTER-PROJECT-DIRECTIVE-GROWGINE-ECOSYSTEM-UNIFIED-SA_1796101359601.txt`
- Extension: `attached_assets/Pasted--MASTER-PROMPT-EXTENSION-SMALL-CORE-TEAM-OPERATING-MODE_1796103571320.txt`
- Accepted Phase 0 direction: `attached_assets/Pasted-Phase-0-audit-is-reviewed-and-accepted-I-approve-the-pr_1796102307195.txt`

This index preserves the source wording in those files and summarizes how it applies to this workspace. It does not replace the full requirements or make unimplemented capabilities appear complete.

## Current product facts

- **Growgine Control Tower:** Separate ecosystem control-plane application, currently at its Phase 1 foundation.
- **Growgine AI:** Existing product with public source audited. Its product database, identity, and domain behavior remain independently owned. A source audit does not prove live service/API access.
- **Ashraya BuildOS:** Existing construction product with public source audited. Its product database, identity, and domain behavior remain independently owned. A source audit does not prove live service/API access.
- **Growdine:** The user confirmed that its private GitHub repository is empty and the application has not been created. Restaurant/Pooja domains in the original directive are future scope, not current code or integration data.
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

## Original phase sequence and extension overlay

The approved source roadmap remains Phase 0 audit; Phase 1 Control Tower; Phase 2 partner/white-label; Phase 3 subscriptions/entitlements; Phase 4 unified workspace; Phase 5 AI; Phase 6 product integrations; Phase 7 marketplace; Phase 8 security/performance/release. The extension adds priorities—core administration, commercial automation, small-team operations, reliability/scale, and business intelligence—as an overlay, not a reordered replacement. See [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md).

## Current state and traceability

Phase 0 source audit is complete. Phase 1 has a working development foundation but its signed-in acceptance flows remain unverified. No production release, live API adapter, cross-product identity federation, tenant provisioning, commercial automation, AI orchestration, or scale validation is claimed.

Every extension section is tracked with phase mapping, status, test evidence, dependencies, and next action in [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md).
