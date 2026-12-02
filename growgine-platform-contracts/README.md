# Growgine Platform Contracts

This private repository is the shared architecture and integration contract for
Growgine Nexus, Growdine, Growgine AI, Ashraya BuildOS, and future operating
systems.

It defines boundaries and compatibility rules. It is not a product application,
does not own customer business data, and does not replace each product's own
architecture documentation.

## Files

- [`CLAUDE.md`](CLAUDE.md) — instructions for Claude Code working in this
  contract repository.
- [`docs/PLATFORM_CONTRACT.md`](docs/PLATFORM_CONTRACT.md) — canonical
  cross-product architecture rules.
- [`templates/PRODUCT_CLAUDE.md`](templates/PRODUCT_CLAUDE.md) — add to the
  root of each product repository.

## Use it from a product repository

Add this repository as a Git submodule so Claude Code and Replit work from the
same versioned contract:

```sh
git submodule add <PRIVATE_REPOSITORY_URL> docs/platform-contract
git submodule update --init --recursive
```

Copy `templates/PRODUCT_CLAUDE.md` to the product repository's root as
`CLAUDE.md`, or merge its rules into an existing `CLAUDE.md` without
overwriting product-specific instructions. The template points Claude Code to
`docs/platform-contract/docs/PLATFORM_CONTRACT.md`.

When the contract changes, update the submodule reference in each product
repository through a reviewed pull request. Do not silently copy a newer
contract into one product while leaving other products on older rules.

## Git and Replit workflow

- Keep each operating system and Nexus in its own repository and Replit project.
- Use a feature branch and pull request for contract or product changes.
- In Replit, connect the relevant repository to its own project and pull the
  reviewed branch through the Git pane.
- Do not repoint the existing Nexus workspace at a product repository.
- Never commit API keys, passwords, customer records, or environment files.

