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
- `MASTER_ARCHITECTURE.md` — canonical control-plane/business-plane architecture
- `MASTER_REQUIREMENTS.md` — source prompt hierarchy and non-negotiable requirements
- `IMPLEMENTATION_ROADMAP.md` and `IMPLEMENTATION_TRACEABILITY.md` — phase gates and evidence-backed requirement status
- `SMALL_CORE_TEAM_OPERATING_MODEL.md` — target team responsibilities, approvals, and automation goals
- `MODULE_REGISTRY.md`, `SECURITY_ARCHITECTURE.md`, `DEPLOYMENT_ARCHITECTURE.md`, and `ADMIN_OPERATIONS.md` — product, security, release, and operations guidance
- `API_CONTRACTS.md` and `DATABASE_DESIGN.md` — current API and control-plane schema boundaries
- `PHASE_3_ENTITLEMENT_TEST_REPORT.md` — current Phase 3 test evidence and verification gates

## Architecture decisions

- Product databases and identities stay separate; the Control Tower stores registry, administration, plan, and entitlement metadata only—not product business data, subscriptions, invoices, or payment records.
- All registry operations require a verified Clerk session plus a database-backed role and permission check.
- Plan and entitlement APIs use dedicated permissions; plan approval only makes immutable versions eligible for grants. Partner accounts are hierarchy-scoped, but the portal does not issue entitlement grants; those remain on the separately authorized Super Admin path.
- The Control Tower resolver does not enforce access inside Growgine AI or Ashraya BuildOS. Product API/tool adapters require owner-approved contracts.
- The first Super Admin is assigned once, only when the signed-in verified email exactly matches `CONTROL_TOWER_FIRST_ADMIN_EMAIL`; revoking that grant does not reopen bootstrap.
- Role invitations are local access records. A recipient claims one after signing in with the matching verified email; the app does not send invitation email.
- Audit records are append-only through the application API; the API exposes no audit update/delete operations.

## Product

The Phase 1 foundation manages products, modules, partner/customer records, roles, member access, invitations, dashboard counts, and audit history. Phase 3 plan/grant control-plane code is partially implemented, and its additive schema is applied to the development database after approval; authenticated end-to-end checks remain pending. Phase 2 Milestone #5 adds partner-scoped onboarding and recoverable provisioning; its additive schema was applied to the development database after explicit approval. Authenticated acceptance tests remain pending. Growgine AI and Ashraya BuildOS are registered based on prior repository audits. The user reports Growdine is being developed in Claude Code; this workspace has not inspected its current repository, so its modules, APIs, integrations, and readiness are unverified.

## User preferences

- Keep Control Tower and product repositories as separate codebases; do not block Control Tower work if Growdine source is not connected here.
- Do not invent Growdine implementation details before its current repository and source are inspected.

## Gotchas

- After changing `lib/api-spec/openapi.yaml`, run codegen before using generated hooks or Zod schemas.
- Clerk web requests use same-origin session cookies; do not add browser bearer-token handling.
- New database schema changes are pushed to development with Drizzle. Replit Publish manages the production schema.
- The public landing route must remain available while signed out; protected API routes enforce access server-side.
- Treat phase goals and scale assumptions as unverified until the traceability matrix records passing evidence.
- Preserve the original directive and its extension in `attached_assets/`; update canonical project docs rather than rewriting those source requirements.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
