# ADR 007: Database Schema and Migrations

-   **Number:** 007
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [006_database_abstraction_and_orm.md](./006_database_abstraction_and_orm.md);
    [008_plugin_database_ownership.md](./008_plugin_database_ownership.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md)

## Context

The CMS and its plugins will evolve their database schemas over time.
Installation, core updates, and plugin installation or updates must
apply schema changes consistently and record which changes have run.

## Decision Drivers

-   Make schema changes reproducible and version-controlled.
-   Support fresh installations and incremental upgrades.
-   Track migration execution reliably.
-   Coordinate migrations with package installation and update
    workflows.

## Considered Options

### Option 1: Doctrine Migrations

Use versioned migration classes and a migration tracking table.

**Advantages:**

-   Mature tooling.
-   Supports ordered migration execution and status tracking.

**Disadvantages:**

-   Migrations require careful authoring and operational handling.

### Option 2: Ad hoc SQL scripts

Run SQL files manually during installation and updates.

**Advantages:**

-   Simple for a very small initial schema.

**Disadvantages:**

-   No robust common history, ordering, or failure-management model.

### Option 3: Schema auto-sync at runtime

Infer and apply schema changes automatically from mappings.

**Advantages:**

-   Can reduce manual migration authoring.

**Disadvantages:**

-   Potentially destructive and difficult to review or reproduce safely.

## Decision

Use explicit, version-controlled migrations for all schema changes.
Provisionally use Doctrine Migrations. Migrations are executed by
installation, update, and plugin lifecycle workflows; normal application
startup must not silently modify the schema.

## Rationale

Explicit migrations make upgrades auditable and reproducible and allow
plugin-owned schema changes to participate in the same lifecycle as core
changes.

## Consequences

### Positive Consequences

-   Known database state can be reconstructed from migration history.
-   Schema changes are reviewable and testable.
-   Plugin installation and updates can use the same mechanism.

### Negative Consequences / Trade-offs

-   Migration authoring and testing add development work.
-   Rollback is not always safe or possible, especially after data
    transformations.

### Neutral Consequences

-   Migration execution order and namespace isolation for plugins need a
    defined policy.

## Implementation Notes

Maintain migration history in the database. Require each migration to
have a stable unique version and deterministic ordering.

Each owner keeps its own migration history table: `core_migrations` for
all core features, which ship in one release, and
`plugin_<plugin-id>_migrations` for each plugin, run through its own
migrations configuration. Each history has its own order; the update
workflow runs core migrations first, then plugin migrations in plugin
dependency order (ADR 018). Removing a plugin's data also removes its
history table.

Core migrations live in `backend/migrations/Core/` with the namespace
`Kcms\Migrations\Core` (proposed overnight, pending review). They
change the tables of all core modules and features of one release, so
they belong to no single module and stay outside the module graph, like
the migrations of a plugin. Only the core `Database` module runs them,
from the directory of the active release. They are written with the
DBAL schema API or plain SQL that runs on MariaDB and MySQL.

MariaDB and MySQL commit schema changes immediately, so a failed
migration can leave its earlier statements applied. Recovery therefore
does not rely on transactions: the update workflow takes a database
snapshot before migrating and restores it on failure (ADR 018). Test migrations
against both fresh and representative upgraded databases. Prefer
forward-fix migrations over assuming every migration can be reversed.

## Security Considerations

Only execute migrations shipped in verified, trusted packages. Treat
migration code as executable server-side code and ensure database
credentials have only the permissions required by the application.

## Open Questions

-   [x] How should failed migrations be recovered when DDL is not
    transactional on the selected database? By restoring a snapshot
    taken before migrating (ADR 018).
-   [x] Should core and each plugin use separate migration version
    tables or a shared table with namespaced versions? Separate tables
    per owner.

## References

-   006_database_abstraction_and_orm.md
-   008_plugin_database_ownership.md
-   022_page_content_and_revision_lifecycle.md
-   014_package_management_architecture.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Place core migrations   Project stakeholders
                          in backend/migrations
                          (proposed overnight)
  2026-12-20              Separate migration      Project stakeholders
                          histories per owner;
                          recover by snapshot
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
