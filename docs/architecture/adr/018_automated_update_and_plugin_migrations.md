# ADR 018: Automated Update and Plugin Migrations

-   **Number:** 018
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [013_plugin_lifecycle_and_dependencies.md](./013_plugin_lifecycle_and_dependencies.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md)

## Context

Core and plugin releases may introduce database schema changes. The
package manager must coordinate package installation with migration
execution and activation, including cases where a migration fails.

## Decision Drivers

-   Run required migrations as part of updates and plugin installation.
-   Avoid enabling code against an incompatible schema.
-   Provide clear failure states and recovery guidance.
-   Keep migration execution controlled and auditable.

## Considered Options

### Option 1: Package lifecycle orchestrates migrations

The package manager invokes the migration subsystem at defined points
during install/update.

**Advantages:**

-   Consistent workflow.
-   Migrations are part of release lifecycle.

**Disadvantages:**

-   Requires explicit ordering and failure-state handling.

### Option 2: Plugins run migrations at application startup

Each plugin checks and applies schema changes when loaded.

**Advantages:**

-   Can appear convenient for plugin authors.

**Disadvantages:**

-   Unexpected runtime schema changes.
-   Difficult to coordinate and diagnose.

### Option 3: Manual migrations

Require administrators to run database scripts separately.

**Advantages:**

-   Simple updater implementation.

**Disadvantages:**

-   Poor user experience and high risk of missed steps.

## Decision

The package lifecycle must orchestrate migrations. New packages are
verified and staged first; required migrations are then run through the
central migration subsystem before the new code or plugin is activated.
Normal application requests must not trigger untracked schema changes.
Failures must stop activation and produce actionable diagnostics.

## Rationale

A central orchestrator can coordinate core and plugin migrations,
maintain migration history, and prevent code from becoming active when
its required schema is missing.

## Consequences

### Positive Consequences

-   Predictable installation and update behavior.
-   Centralized migration logs and status.
-   Plugins follow the same schema lifecycle as core.

### Negative Consequences / Trade-offs

-   A failed migration can leave the database in an intermediate state.
-   Filesystem rollback does not automatically reverse database changes.

### Neutral Consequences

-   Migration order must account for core prerequisites and plugin
    dependencies.

## Implementation Notes

Define preflight checks, migration ordering, transaction behavior where
supported, backup hooks, failure states, and post-migration activation.
Require migrations to be repeat-safe where possible and to report
failures clearly. Prefer forward fixes over automatic destructive down
migrations.

## Security Considerations

Only execute migrations from verified packages and under an
appropriately restricted database account. Log migration identity and
outcome without logging sensitive data.

## Open Questions

-   [ ] Should an update run in maintenance mode while migrations
    execute?
-   [ ] What is the recovery procedure for a partially applied
    non-transactional migration?

## References

-   007_database_schema_and_migrations.md
-   013_plugin_lifecycle_and_dependencies.md
-   017_application_update_and_rollback_strategy.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
