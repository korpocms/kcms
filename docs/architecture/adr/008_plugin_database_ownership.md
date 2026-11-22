# ADR 008: Plugin Database Ownership

-   **Number:** 008
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md)

## Context

Plugins may introduce their own tables and persistent data. The CMS
needs clear ownership boundaries so plugin installation, upgrades,
disabling, and uninstallation do not corrupt core or other plugin data.

## Decision Drivers

-   Allow plugins to evolve their own schema.
-   Make ownership and lifecycle responsibilities explicit.
-   Avoid core schema changes for every plugin feature.
-   Preserve data safely during plugin removal.

## Considered Options

### Option 1: Plugin-owned tables and migrations

Each plugin defines and maintains its own schema through migrations.

**Advantages:** - C - l - e - a - r -\
- o - w - n - e - r - s - h - i - p - ; -\
- i - n - d - e - p - e - n - d - e - n - t -\
- p - l - u - g - i - n -\
- e - v - o - l - u - t - i - o - n - ; -\
- p - r - e - d - i - c - t - a - b - l - e -\
- i - n - s - t - a - l - l - a - t - i - o - n - .

**Disadvantages:** - C - r - o - s - s - - - p - l - u - g - i - n -\
- r - e - l - a - t - i - o - n - s - h - i - p - s -\
- r - e - q - u - i - r - e -\
- e - x - p - l - i - c - i - t -\
- c - o - n - t - r - a - c - t - s -\
- a - n - d -\
- c - o - o - r - d - i - n - a - t - i - o - n - .

### Option 2: All tables owned by core

Core defines and migrates every plugin's tables.

**Advantages:** - C - e - n - t - r - a - l - i - z - e - d -\
- s - c - h - e - m - a -\
- g - o - v - e - r - n - a - n - c - e - .

**Disadvantages:** - T - i - g - h - t - l - y -\
- c - o - u - p - l - e - s -\
- c - o - r - e -\
- r - e - l - e - a - s - e - s -\
- t - o -\
- p - l - u - g - i - n -\
- r - e - l - e - a - s - e - s - .

### Option 3: Shared generic extension tables

Store plugin-specific data in generic key/value or document tables.

**Advantages:** - C - a - n -\
- r - e - d - u - c - e -\
- t - a - b - l - e -\
- c - r - e - a - t - i - o - n - .

**Disadvantages:** - W - e - a - k -\
- t - y - p - i - n - g - , -\
- d - i - f - f - i - c - u - l - t -\
- q - u - e - r - y - i - n - g - , -\
- a - n - d -\
- p - o - o - r -\
- f - i - t -\
- f - o - r -\
- r - e - l - a - t - i - o - n - a - l -\
- p - l - u - g - i - n -\
- f - e - a - t - u - r - e - s - .

## Decision

Each plugin owns its plugin-specific tables and schema migrations. Core
owns shared platform tables and contracts. Plugins must not modify core
or another plugin's tables except through explicitly documented
integration contracts.

## Rationale

Plugin-owned schema makes plugins independently packageable and
maintainable while preserving clear responsibility for data structures.

## Consequences

### Positive Consequences

-   Plugin schemas can evolve with plugin releases.
-   Core remains independent of optional feature tables.
-   Ownership is clear for maintenance and backup planning.

### Negative Consequences / Trade-offs

-   Cross-plugin data relationships require careful design.
-   Uninstalling a plugin cannot assume its data should be deleted.

### Neutral Consequences

-   The CMS may provide shared identity, permissions, media, and
    settings services that plugins reference rather than duplicate.

## Implementation Notes

Require migrations to be namespaced to the owning plugin. Record
migration ownership. Plugin uninstall should default to retaining plugin
data; data deletion must be a separate, explicit, confirmed operation
with backup guidance.

## Security Considerations

Prevent plugins from bypassing authorization by directly exposing their
tables. Enforce access through plugin services and the backend
authorization model.

## Open Questions

-   [ ] What shared core entities may plugins reference, and how are
    compatibility constraints expressed?

## References

-   007_database_schema_and_migrations.md
-   009_plugin_architecture.md
-   020_backup_and_restore_strategy.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
