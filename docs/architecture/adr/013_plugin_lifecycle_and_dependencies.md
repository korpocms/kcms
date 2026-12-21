# ADR 013: Plugin Lifecycle and Dependencies

-   **Number:** 013
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [010_plugin_package_structure.md](./010_plugin_package_structure.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md)

**Deferred:** The implementation of this decision was removed on
2026-12-21. It returns once the plugin boundary is redesigned for typed
failures instead of exceptions.

## Context

Plugins can be installed, enabled, disabled, upgraded, and uninstalled.
They may depend on particular CMS versions or other plugins. Lifecycle
operations must coordinate code, migrations, routes, and frontend
registration.

## Decision Drivers

-   Make plugin state explicit.
-   Prevent incompatible combinations from being activated.
-   Handle dependencies deterministically.
-   Preserve plugin data by default.

## Considered Options

### Option 1: Managed lifecycle with manifest dependencies

Track plugin state and validate compatibility and dependencies at each
lifecycle transition.

**Advantages:**

-   Predictable operations and clear diagnostics.

**Disadvantages:**

-   Requires dependency resolution and lifecycle orchestration.

### Option 2: Manual file-copy lifecycle

Treat plugin installation as copying files and enabling a flag.

**Advantages:**

-   Simple initial implementation.

**Disadvantages:**

-   Does not adequately manage migrations, dependencies, or cleanup.

### Option 3: No dependency model

Allow plugins to assume other plugins are present.

**Advantages:**

-   Low initial complexity.

**Disadvantages:**

-   Creates fragile installations and difficult support cases.

## Decision

Implement a managed plugin lifecycle with explicit
installed/enabled/disabled states, manifest-based compatibility
declarations, and dependency checks. Disabling a plugin must not delete
its files or data. Uninstallation must preserve plugin data by default;
data deletion requires a separate explicit operation.

## Rationale

The plugin lifecycle is closely coupled to package management, schema
migrations, and persistent storage. Making it explicit avoids unsafe
implicit behavior.

## Consequences

### Positive Consequences

-   Clear plugin status and compatibility reporting.
-   Predictable enable/disable behavior.
-   Reduced risk of accidental data loss.

### Negative Consequences / Trade-offs

-   Dependency resolution and failure recovery add complexity.
-   Some plugins may require maintenance-mode operations during
    lifecycle transitions.

### Neutral Consequences

-   The initial dependency model may be limited to version constraints
    and direct plugin dependencies.

## Implementation Notes

Validate PHP and contract compatibility (ADR 014) before activation. Run
plugin migrations before enabling newly installed code. On disable,
remove registrations while retaining code and data. On uninstall,
require explicit confirmation for any destructive data-removal option.

### First Implementation (proposed overnight, pending review)

-   The registry is the table `packages_installed` of the Packages
    feature: ID, type, version, source, state (`enabled`, `disabled`,
    `failed`), directory, installation time, and the failure reason.
-   Administrators with `packages.manage` list, enable, and disable
    plugins through `v1/packages.plugins.*`. Enabling checks the
    manifest and requirements and runs pending plugin migrations.
    Until the update mechanism exists, migrations run on enable without
    a snapshot; updates will run them inside the update window
    (ADR 018).
-   In the development release, the environment variable
    `KCMS_LINKED_PLUGINS` lists plugin directories inside the checkout,
    such as `plugins/example`. They count as installed plugins without a
    source. Other releases ignore the variable and never load a plugin
    without a source.

## Security Considerations

Only trusted administrators may manage plugins. Log lifecycle
operations. Do not assume disabled PHP code is sandboxed; ensure it is
not loaded or registered when disabled.

## Open Questions

-   [x] Should dependency cycles be prohibited? Yes. Plugin
    dependencies are not supported in the first release (ADR 009); once
    they are, installing a plugin that would close a cycle is rejected.
    Every lifecycle transition can then run in dependency order:
    install, migrate, and enable a dependency before its dependants,
    and disable dependants before their dependency.
-   [x] Should plugin removal be blocked when another enabled plugin
    depends on it? Not applicable while plugin dependencies are not
    supported (ADR 009). The ADR that introduces them decides it, and
    must cover a revoked plugin that is disabled automatically.

## References

-   007_database_schema_and_migrations.md
-   014_package_management_architecture.md
-   019_persistent_installation_storage.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Mark the implementation Project stakeholders
                          as deferred
  2026-12-21              Record the registry     Project stakeholders
                          and linked development
                          plugins (proposed
                          overnight, pending
                          review)
  2026-12-20              Check contract instead  Project stakeholders
                          of CMS compatibility
  2026-12-20              Prohibit dependency     Project stakeholders
                          cycles; defer removal
                          rules
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
