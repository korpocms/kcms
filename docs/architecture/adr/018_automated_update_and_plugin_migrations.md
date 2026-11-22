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

**Advantages:** - C - o - n - s - i - s - t - e - n - t -\
- w - o - r - k - f - l - o - w - ; -\
- m - i - g - r - a - t - i - o - n - s -\
- a - r - e -\
- p - a - r - t -\
- o - f -\
- r - e - l - e - a - s - e -\
- l - i - f - e - c - y - c - l - e - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- e - x - p - l - i - c - i - t -\
- o - r - d - e - r - i - n - g -\
- a - n - d -\
- f - a - i - l - u - r - e - - - s - t - a - t - e -\
- h - a - n - d - l - i - n - g - .

### Option 2: Plugins run migrations at application startup

Each plugin checks and applies schema changes when loaded.

**Advantages:** - C - a - n -\
- a - p - p - e - a - r -\
- c - o - n - v - e - n - i - e - n - t -\
- f - o - r -\
- p - l - u - g - i - n -\
- a - u - t - h - o - r - s - .

**Disadvantages:** - U - n - e - x - p - e - c - t - e - d -\
- r - u - n - t - i - m - e -\
- s - c - h - e - m - a -\
- c - h - a - n - g - e - s - ; -\
- d - i - f - f - i - c - u - l - t -\
- t - o -\
- c - o - o - r - d - i - n - a - t - e -\
- a - n - d -\
- d - i - a - g - n - o - s - e - .

### Option 3: Manual migrations

Require administrators to run database scripts separately.

**Advantages:** - S - i - m - p - l - e -\
- u - p - d - a - t - e - r -\
- i - m - p - l - e - m - e - n - t - a - t - i - o - n - .

**Disadvantages:** - P - o - o - r -\
- u - s - e - r -\
- e - x - p - e - r - i - e - n - c - e -\
- a - n - d -\
- h - i - g - h -\
- r - i - s - k -\
- o - f -\
- m - i - s - s - e - d -\
- s - t - e - p - s - .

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
