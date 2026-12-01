# Development Guide

## Workspace commands

```bash
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/growgine-control-tower run dev
pnpm run typecheck
PORT=18411 BASE_PATH=/ pnpm run build
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/db run push
```

The database `push` command is for the development environment only. Do not run a production migration without a reviewed plan and explicit approval.

## Change workflow

1. Check [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) and [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) before adding a feature.
2. Preserve the original requirements sources in `attached_assets/`; update canonical docs instead of rewriting those source prompts.
3. For API changes, update `lib/api-spec/openapi.yaml`, run codegen, then update server routes and clients together.
4. Keep product databases and identities independent. Use approved API/event contracts rather than direct cross-product database access.
5. Add validation, authorization, audit behavior, failure handling, and tests together for any new privileged workflow.
6. Run typecheck/build and relevant tests. Record precisely what was and was not exercised.
7. Never commit secrets or production data. Do not overwrite uncommitted user work, force-push, or deploy unreviewed code.

## Current Phase 1 verification boundary

The latest full workspace build/typecheck passed on December 1, 2026. The public authentication pages and anonymous API denial were checked. A signed-in preview session was unavailable to the agent, so authenticated CRUD, role boundaries, bootstrap, invitation claim, and audit completeness still need an appropriate development test identity.

## Source control

The original project directive uses GitHub and Claude Code as the source workflow. This document does not assert a verified remote, branch policy, or synchronized product repository. Check the current workspace's actual Git configuration before pushing or changing branch state.
