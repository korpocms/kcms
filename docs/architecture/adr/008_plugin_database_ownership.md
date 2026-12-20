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

**Advantages:**

-   Clear ownership.
-   Independent plugin evolution.
-   Predictable installation.

**Disadvantages:**

-   Cross-plugin relationships require explicit contracts and
    coordination.

### Option 2: All tables owned by core

Core defines and migrates every plugin's tables.

**Advantages:**

-   Centralized schema governance.

**Disadvantages:**

-   Tightly couples core releases to plugin releases.

### Option 3: Shared generic extension tables

Store plugin-specific data in generic key/value or document tables.

**Advantages:**

-   Can reduce table creation.

**Disadvantages:**

-   Weak typing, difficult querying, and poor fit for relational plugin
    features.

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

Require migrations to be namespaced to the owning plugin. Each plugin
has its own migration history table, `plugin_<plugin-id>_migrations`
(ADR 007), and its tables carry a prefix derived from its ID. Plugin uninstall should default to retaining plugin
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
  2026-12-20              Give each plugin its    Project stakeholders
                          own migration history
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
