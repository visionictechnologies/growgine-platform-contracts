# Growgine Control Tower

The Growgine Control Tower is a central console for cataloguing ecosystem products and modules, managing partner/customer records, and administering access and audit history.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the shared API server
- `pnpm --filter @workspace/growgine-control-tower run dev` — run the Control Tower web app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push schema changes to the development database only
- Replit-managed environment: PostgreSQL connection and Clerk keys are provisioned by the workspace
- `CONTROL_TOWER_FIRST_ADMIN_EMAIL` — trusted email allowed to claim the one-time initial Super Admin grant after verified sign-in

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Web: React 19 + Vite + Wouter + TanStack Query
- Identity: Replit-managed Clerk with same-origin session cookies
- API: Express 5 with Clerk middleware
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/growgine-control-tower/` — Control Tower frontend artifact at `/`
- `artifacts/api-server/` — shared Express API at `/api`
- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/api-client-react/` and `lib/api-zod/` — generated client hooks and server validation schemas
- `lib/db/src/schema/control-tower.ts` — Control Tower database schema
- `PHASE_0_AUDIT.md` — repository audit and phased architecture record

## Architecture decisions

- Product databases and identities stay separate; the Control Tower stores ecosystem registry and administration data only.
- All registry operations require a verified Clerk session plus a database-backed role and permission check.
- The first Super Admin is assigned once, only when the signed-in verified email exactly matches `CONTROL_TOWER_FIRST_ADMIN_EMAIL`; revoking that grant does not reopen bootstrap.
- Role invitations are local access records. A recipient claims one after signing in with the matching verified email; the app does not send invitation email.
- Audit records are append-only through the application API; the API exposes no audit update/delete operations.

## Product

The first phase manages products, modules, partner/customer records, roles, member access, invitations, dashboard counts, and audit history. Growgine AI and Ashraya BuildOS are registered based on repository audits. Growdine is a planned product only: its application has not been built, and no modules or integrations are registered for it.

## User preferences

- Do not block Control Tower development on the empty, private Growdine repository.
- Do not invent Growdine implementation details before its requirements and source code exist.

## Gotchas

- After changing `lib/api-spec/openapi.yaml`, run codegen before using generated hooks or Zod schemas.
- Clerk web requests use same-origin session cookies; do not add browser bearer-token handling.
- New database schema changes are pushed to development with Drizzle. Replit Publish manages the production schema.
- The public landing route must remain available while signed out; protected API routes enforce access server-side.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
