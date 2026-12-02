# Claude Code instructions

This repository is the canonical shared contract for the Growgine ecosystem.
Before editing it, read [`docs/PLATFORM_CONTRACT.md`](docs/PLATFORM_CONTRACT.md)
and check for existing decisions before introducing new ones.

Keep this repository focused on stable cross-product terms, security
invariants, and versioned API/event contracts. Do not put product business
logic, customer records, credentials, or unapproved prices here.

When a proposed change affects a product's database, identity, commercial
authority, external integration, production system, or AI permissions, record
the decision needed and stop before assuming the answer. Preserve backward
compatibility where possible, add a migration path for breaking contract
changes, and update the product-repository template if its instructions change.

Work on a branch, run the available checks, and summarize compatibility impact
before proposing a pull request. Never publish, deploy, or expose secrets.

