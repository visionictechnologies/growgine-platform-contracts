# Deployment Architecture

## Current development topology

- `artifacts/growgine-control-tower` is the React/Vite Control Tower web artifact at `/`.
- `artifacts/api-server` is the shared Express API service under `/api`.
- `artifacts/mockup-sandbox` is a separate component-preview service, not the Control Tower customer application.
- The Control Tower uses the workspace PostgreSQL development environment and Replit-managed Clerk development configuration.
- Managed workflows are defined by the existing artifact configuration. Do not create duplicate manual workflows.

## Current verification

The workspace typecheck/build passed with `PORT=18411 BASE_PATH=/ pnpm run build`. The API health route returned HTTP 200 and protected routes returned HTTP 401 without a signed-in session. The public sign-in/sign-up pages rendered. The preview browser was not signed in, so the dashboard and authenticated flows were not inspected.

The preview displayed Clerk's development-key warning. Do not treat development credentials or a development preview as production auth configuration.

## Production boundary

No production deployment, production database, production migration, backup/restore, domain, or live product integration was verified or changed. Do not claim the app is production-ready from the successful build alone.

Before release:

1. Confirm production identity/auth settings and domain behavior in the supported Replit workflow.
2. Review the production database schema/migration plan; preserve the development database and product databases.
3. Verify health/readiness, logs, session and protected route behavior, and rollback procedure in an isolated environment.
4. Confirm backup and restore capabilities and test recovery before setting RTO/RPO.
5. Verify only reviewed and tested changes are published; require human approval for production release.
6. Measure workload before choosing or changing deployment capacity; no partner/user scale is currently validated.

## Infrastructure rule

Replit remains the application infrastructure, database, secrets, storage, hosting, and deployment environment. External payment, AI, email, messaging, or product APIs may be integrations, not replacement infrastructure. Product apps remain independently deployable and communicate through approved APIs/events.

See [DATABASE_DESIGN.md](DATABASE_DESIGN.md) for data ownership and [ADMIN_OPERATIONS.md](ADMIN_OPERATIONS.md) for current access procedures.
