# Admin Operations

## Current access model

- Use the public Control Tower sign-in/sign-up page.
- The initial Super Admin grant is claimed once by the account whose verified email matches the configured initial-admin setting. Do not publish or copy that configured address into documentation.
- A first authenticated session runs the idempotent initial registry seed path.
- Subsequent access is based on database membership, role, status, and permission checks.
- If an account is signed in but is not authorized, ask the current Super Admin to create a local invitation or review membership.

## Invitation behavior

The Control Tower stores an invitation record and role. It does not send email. The administrator must share the sign-in page separately. The recipient must verify and sign in using the invited email to claim the grant. Pending records may be revoked; the first Super Admin bootstrap cannot be bypassed by creating an invitation.

## Current administration capabilities

- View and edit product/module registry records.
- View and edit internal partner/customer reference records.
- Manage Control Tower roles and members.
- Create/revoke local access invitations.
- View application audit activity.

These are administrative reference functions; they do not create product tenants, provision product services, grant product entitlements, change product subscriptions, or send communications.

## Current operational limitations

- No partner/customer self-service portal or delegated tenant administration.
- No billing, subscription/renewal automation, commission calculation, or payment processing.
- No email delivery or shared notification engine.
- No support/ticketing, AI operations assistant, workflow engine, monitoring/incident dashboard, cost dashboard, or customer health scoring.
- No production backup/recovery runbook or restore evidence has been verified.
- No signed-in preview walkthrough has been completed by the agent.

## Safe operations

1. Use the Control Tower UI rather than direct database edits for supported records so application validation and audit events run.
2. Never paste secrets, tokens, or customer credentials into source, documentation, issue descriptions, or audit summaries.
3. Do not create fictional revenue, product status, tenant, or integration data.
4. Do not use Growdine modules or API claims before its application and approved scope exist.
5. Before production migration or publishing, review the deployment and database docs and obtain explicit approval.
6. For access problems, verify that the user completed verified sign-in and that the membership is active; do not weaken API checks to bypass the issue.

## Future runbooks

Add controlled procedures for onboarding, failed provisioning, billing exceptions, support escalation, incidents, releases, backup restoration, and data export/deletion only when the underlying capability and owner decisions exist.
