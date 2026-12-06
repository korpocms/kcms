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

**Advantages:** - M - a - t - u - r - e -\
- t - o - o - l - i - n - g - ; -\
- s - u - p - p - o - r - t - s -\
- o - r - d - e - r - e - d -\
- m - i - g - r - a - t - i - o - n -\
- e - x - e - c - u - t - i - o - n -\
- a - n - d -\
- s - t - a - t - u - s -\
- t - r - a - c - k - i - n - g - .

**Disadvantages:** - M - i - g - r - a - t - i - o - n - s -\
- r - e - q - u - i - r - e -\
- c - a - r - e - f - u - l -\
- a - u - t - h - o - r - i - n - g -\
- a - n - d -\
- o - p - e - r - a - t - i - o - n - a - l -\
- h - a - n - d - l - i - n - g - .

### Option 2: Ad hoc SQL scripts

Run SQL files manually during installation and updates.

**Advantages:** - S - i - m - p - l - e -\
- f - o - r -\
- a -\
- v - e - r - y -\
- s - m - a - l - l -\
- i - n - i - t - i - a - l -\
- s - c - h - e - m - a - .

**Disadvantages:** - N - o -\
- r - o - b - u - s - t -\
- c - o - m - m - o - n -\
- h - i - s - t - o - r - y - , -\
- o - r - d - e - r - i - n - g - , -\
- o - r -\
- f - a - i - l - u - r - e - - - m - a - n - a - g - e - m - e - n - t
-\
- m - o - d - e - l - .

### Option 3: Schema auto-sync at runtime

Infer and apply schema changes automatically from mappings.

**Advantages:** - C - a - n -\
- r - e - d - u - c - e -\
- m - a - n - u - a - l -\
- m - i - g - r - a - t - i - o - n -\
- a - u - t - h - o - r - i - n - g - .

**Disadvantages:** - P - o - t - e - n - t - i - a - l - l - y -\
- d - e - s - t - r - u - c - t - i - v - e -\
- a - n - d -\
- d - i - f - f - i - c - u - l - t -\
- t - o -\
- r - e - v - i - e - w -\
- o - r -\
- r - e - p - r - o - d - u - c - e -\
- s - a - f - e - l - y - .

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
have a stable unique version and deterministic ordering. Test migrations
against both fresh and representative upgraded databases. Prefer
forward-fix migrations over assuming every migration can be reversed.

## Security Considerations

Only execute migrations shipped in verified, trusted packages. Treat
migration code as executable server-side code and ensure database
credentials have only the permissions required by the application.

## Open Questions

-   [ ] How should failed migrations be recovered when DDL is not
    transactional on the selected database?
-   [ ] Should core and each plugin use separate migration version
    tables or a shared table with namespaced versions?

## References

-   006_database_abstraction_and_orm.md
-   008_plugin_database_ownership.md
-   022_page_content_and_revision_lifecycle.md
-   014_package_management_architecture.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
