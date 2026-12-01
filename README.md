# Growgine Ecosystem Control Tower

The Growgine Control Tower is the ecosystem control-plane project. The current Phase 1 foundation provides a protected registry and administration workspace; it is not yet the complete partner, customer, commercial, or support platform described in the master requirements.

## Current status

- **Phase 0:** Repository source audit and architecture record are complete. Growgine AI and Ashraya BuildOS were audited from public source; their live deployments, databases, and integrations were not verified.
- **Phase 1:** Control Tower frontend, API, development schema, product/module registry, partner/customer records, role checks, invitation records, and append-only-through-API audit path are implemented. Build and typechecks pass. The authenticated dashboard and CRUD flows still need signed-in end-to-end verification.
- **Product adapters:** No live product API integration is claimed. Read-only contract/health work depends on approved product API contracts and access.
- **Growdine:** Planned only. The user confirmed its private repository is empty and the application has not been created.
- **Production:** No production migration or deployment was performed or verified.

## Development

See [DEVELOPMENT.md](DEVELOPMENT.md) for workspace commands, checks, and change boundaries. The current preview uses development authentication configuration; do not treat it as a production readiness check.

## Canonical documentation

| Topic | Document |
| --- | --- |
| Consolidated source requirements | [MASTER_REQUIREMENTS.md](MASTER_REQUIREMENTS.md) |
| Target architecture | [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md) |
| Phases and gates | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) |
| Requirement status and tests | [IMPLEMENTATION_TRACEABILITY.md](IMPLEMENTATION_TRACEABILITY.md) |
| Small-team operating model | [SMALL_CORE_TEAM_OPERATING_MODEL.md](SMALL_CORE_TEAM_OPERATING_MODEL.md) |
| Product/module seed registry | [MODULE_REGISTRY.md](MODULE_REGISTRY.md) |
| Security boundaries | [SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md) |
| Deployment boundaries | [DEPLOYMENT_ARCHITECTURE.md](DEPLOYMENT_ARCHITECTURE.md) |
| Admin procedures and limitations | [ADMIN_OPERATIONS.md](ADMIN_OPERATIONS.md) |
| API contracts | [API_CONTRACTS.md](API_CONTRACTS.md) |
| Database ownership and schema | [DATABASE_DESIGN.md](DATABASE_DESIGN.md) |
| Phase 0 source audit | [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md) |
| Change history | [CHANGELOG.md](CHANGELOG.md) |

The original master directive and its operating-model extension remain the requirements sources in `attached_assets/`; these documents organize and track them and do not replace them.
