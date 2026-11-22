# ADR 013: Plugin Lifecycle and Dependencies

-   **Number:** 013
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [010_plugin_package_structure.md](./010_plugin_package_structure.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md)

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

**Advantages:** - P - r - e - d - i - c - t - a - b - l - e -\
- o - p - e - r - a - t - i - o - n - s -\
- a - n - d -\
- c - l - e - a - r -\
- d - i - a - g - n - o - s - t - i - c - s - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- d - e - p - e - n - d - e - n - c - y -\
- r - e - s - o - l - u - t - i - o - n -\
- a - n - d -\
- l - i - f - e - c - y - c - l - e -\
- o - r - c - h - e - s - t - r - a - t - i - o - n - .

### Option 2: Manual file-copy lifecycle

Treat plugin installation as copying files and enabling a flag.

**Advantages:** - S - i - m - p - l - e -\
- i - n - i - t - i - a - l -\
- i - m - p - l - e - m - e - n - t - a - t - i - o - n - .

**Disadvantages:** - D - o - e - s -\
- n - o - t -\
- a - d - e - q - u - a - t - e - l - y -\
- m - a - n - a - g - e -\
- m - i - g - r - a - t - i - o - n - s - , -\
- d - e - p - e - n - d - e - n - c - i - e - s - , -\
- o - r -\
- c - l - e - a - n - u - p - .

### Option 3: No dependency model

Allow plugins to assume other plugins are present.

**Advantages:** - L - o - w -\
- i - n - i - t - i - a - l -\
- c - o - m - p - l - e - x - i - t - y - .

**Disadvantages:** - C - r - e - a - t - e - s -\
- f - r - a - g - i - l - e -\
- i - n - s - t - a - l - l - a - t - i - o - n - s -\
- a - n - d -\
- d - i - f - f - i - c - u - l - t -\
- s - u - p - p - o - r - t -\
- c - a - s - e - s - .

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

Validate CMS/PHP compatibility and dependencies before activation. Run
plugin migrations before enabling newly installed code. On disable,
remove registrations while retaining code and data. On uninstall,
require explicit confirmation for any destructive data-removal option.

## Security Considerations

Only trusted administrators may manage plugins. Log lifecycle
operations. Do not assume disabled PHP code is sandboxed; ensure it is
not loaded or registered when disabled.

## Open Questions

-   [ ] Should dependency cycles be prohibited?
-   [ ] Should plugin removal be blocked when another enabled plugin
    depends on it?

## References

-   007_database_schema_and_migrations.md
-   014_package_management_architecture.md
-   019_persistent_installation_storage.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
