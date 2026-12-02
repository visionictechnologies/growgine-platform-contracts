# Product repository instructions

This repository implements one product in the Growgine ecosystem. Before
changing code, read:

1. `docs/platform-contract/docs/PLATFORM_CONTRACT.md` — the shared ecosystem
   contract (Git submodule).
2. The product's own architecture, development, security, and API documents.
3. The existing code and tests for the area being changed.

Preserve this product's existing data ownership, identity, domain behavior, and
local architecture. Nexus is a control plane, not a shared product database.
Implement product/module/submodule authorization in this product's server-side
APIs and jobs; UI visibility alone does not enforce access.

Treat each grantable module as a complete vertical slice: UI, API, data,
permissions, dependency checks, tests, audit, and lifecycle behavior. Scope all
reads, writes, exports, integrations, and AI/voice-agent tools to the current
user, customer tenant, and active product/module grants.

Do not invent modules, product APIs, partner terms, prices, providers, or
subscription authority. Do not add credentials to code, prompts, logs, or
GitHub. Use approved Replit Secrets or an explicitly connected provider
integration for secrets.

Before a broad change, report the relevant existing implementation, contract
gaps, migration impact, and test plan. Work on a feature branch, run the
appropriate checks, and describe what remains unverified. Never deploy or
change production data without explicit approval.

