# Small Core Team Operating Model

## Purpose

Design the Growgine ecosystem so operational work grows more slowly than the partner/customer base. The Control Tower is the intended command centre; the current application is an early Phase 1 foundation, not yet an automated operating platform.

## Roles and responsibility boundaries

### Super Admin — Founder / Product Owner

Owns product vision, product/module strategy, pricing and packaging decisions, strategic partner relationships, commercial approvals, business growth, and exceptional security or financial decisions. Routine data entry and technical administration should move into guided, audited workflows as those capabilities are implemented.

### Small central team

The following are responsibility areas, not mandatory separate accounts. One person may hold multiple approved roles.

| Responsibility area | Primary duties | Routine work to reduce |
| --- | --- | --- |
| Senior technical/platform engineer | Architecture, data and infrastructure, security, reliability, integrations, deployment, technical escalations | Manual tenant setup, repeated database edits, untracked production changes |
| Full-stack engineer / QA | Features, bug fixes, module maintenance, regression and integration tests, release verification | Manual regression across every account; repeated one-off implementations |
| Partner operations / customer success | Partner onboarding/training, customer escalations, support monitoring, renewal coordination | Copying account details between products; individually chasing routine reminders |

Add or delegate responsibilities through scoped roles and auditable policies; do not grant broad permissions simply because someone has a job title.

## Operating principles

1. **One source of truth per domain.** The Control Tower owns ecosystem metadata and its own partner/customer references. Product applications retain their business data and current identity authorities.
2. **Self-service with delegated scope.** Partners and customers should administer only their own permitted downstream accounts after tenant boundaries and policies are tested.
3. **Automate safe, repeatable work.** Provisioning, renewals, notifications, support routing, and reporting require idempotency, retries, visible state, and audit trails.
4. **Keep high-impact actions approval-gated.** Payments, refunds, commissions, pricing, suspension, data export/deletion, privilege changes, and production infrastructure changes require explicit authorization.
5. **AI proposes or executes only through governed tools.** Every action checks identity, scope, entitlement, confirmation policy, and audit requirements. No unrestricted database access.
6. **Show uncertainty.** Distinguish measured values from estimates; surface failed/partial workflows rather than showing silent success.
7. **Scale by evidence.** Hundreds of partners and thousands of tenants are target design assumptions, not current capacity claims.

## Automation maturity path

| Capability | Intended operational benefit | Gate before automation |
| --- | --- | --- |
| Partner/customer onboarding | Move routine account creation out of engineering | Tenant hierarchy, partner grants, idempotent provisioning, failure recovery, audit |
| Subscription and renewals | Reduce manual billing coordination | Approved commercial rules, authoritative subscription source, verified payment events |
| Module activation | Keep access aligned with purchases | Effective-entitlement model enforced in backend APIs and AI tools |
| Support and knowledge | Resolve common issues before technical escalation | Scoped product/account context, documented ownership, privacy and escalation rules |
| Notifications | Reduce manual reminders and status updates | Approved providers, consent, templates, retries, delivery tracking, brand boundaries |
| Monitoring and releases | Detect issues and reduce per-tenant maintenance | Measured health signals, incident ownership, tested rollback and migration controls |
| Business intelligence | Prioritize partner/customer attention | Reliable usage, subscription, support and revenue events with scope-aware reporting |

## Approval and escalation model

- **Business/commercial:** Super Admin approval for pricing, discounts, partner commercial terms, commissions, refunds, and paid commitments.
- **Security/data:** explicit approval for privilege changes, tenant access, support impersonation, data exports/deletions, retention changes, and security configuration.
- **Engineering/release:** review and automated checks before production changes; test migrations and maintain a recovery plan.
- **External communications:** provider, consent, language, branding, and opt-out rules must be configured before sending.
- **AI actions:** sensitive writes require a human confirmation step and must record request, approval, result, and failures.
- **Incidents:** technical owner leads response; the Super Admin receives a plain-language impact summary and makes business decisions.

## Current operating state

The Control Tower currently supports an internal registry/admin slice and local access-invitation records. It does not yet provide partner/customer self-service, tenant provisioning, subscription automation, email delivery, a support portal, workflow engine, AI command centre, monitoring dashboard, or backup/recovery evidence. Refer to [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) and [ADMIN_OPERATIONS.md](ADMIN_OPERATIONS.md) before treating a target capability as available.

## Capacity and staffing measures

Track, once reliable source events exist:

- Manual operations hours per onboarded partner/customer.
- Provisioning completion time and retry/failure rate.
- Support requests per active account and time to resolution.
- Renewal and payment exceptions requiring a person.
- Release incidents and rollback time.
- Infrastructure and integration cost per active account.

Do not set numerical service levels or claim staffing ratios until the data is collected and agreed.
