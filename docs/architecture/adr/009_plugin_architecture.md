# ADR 009: Plugin Architecture

-   **Number:** 009
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [010_plugin_package_structure.md](./010_plugin_package_structure.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md)

## Context

The CMS must be extensible. Plugins may add database tables, backend
API endpoints and services, application navigation and sub-pages,
permissions, feature-specific storage, and public-page block types.
Public pages and their routes remain owned by the CMS; plugins do not
register public pages or public page routes.

## Decision Drivers

-   Allow optional features to be installed independently.
-   Keep core small and stable.
-   Provide predictable extension points.
-   Support plugin lifecycle and compatibility management.

## Considered Options

### Option 1: First-class modular plugin system

Define manifests, lifecycle, backend/frontend contracts, migrations, and
storage ownership.

**Advantages:** - S - u - p - p - o - r - t - s -\
- t - h - e -\
- r - e - q - u - i - r - e - d -\
- e - x - t - e - n - s - i - b - i - l - i - t - y -\
- c - o - h - e - r - e - n - t - l - y - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- c - a - r - e - f - u - l -\
- A - P - I -\
- d - e - s - i - g - n -\
- a - n - d -\
- c - o - m - p - a - t - i - b - i - l - i - t - y -\
- p - o - l - i - c - y - .

### Option 2: Copy modifications into core

Customize installations by editing core files.

**Advantages:** - S - i - m - p - l - e -\
- f - o - r -\
- o - n - e - - - o - f - f -\
- c - h - a - n - g - e - s - .

**Disadvantages:** - U - p - d - a - t - e - s -\
- b - e - c - o - m - e -\
- d - i - f - f - i - c - u - l - t -\
- a - n - d -\
- c - h - a - n - g - e - s -\
- a - r - e -\
- n - o - t -\
- i - n - d - e - p - e - n - d - e - n - t - l - y -\
- p - a - c - k - a - g - e - a - b - l - e - .

### Option 3: Frontend-only plugins

Allow UI extensions but no backend or schema contribution.

**Advantages:** - S - i - m - p - l - e - r -\
- s - e - c - u - r - i - t - y -\
- a - n - d -\
- r - u - n - t - i - m - e -\
- m - o - d - e - l - .

**Disadvantages:** - I - n - s - u - f - f - i - c - i - e - n - t -\
- f - o - r -\
- p - l - u - g - i - n - s -\
- t - h - a - t -\
- n - e - e - d -\
- t - a - b - l - e - s - , -\
- A - P - I - s - , -\
- a - n - d -\
- b - u - s - i - n - e - s - s -\
- l - o - g - i - c - .

## Decision

Provide a first-class plugin system. Plugins are separately packaged
modules that can declare compatibility, dependencies, backend
integration, application frontend bundles, block types, migrations,
permissions, navigation, and plugin-owned storage. Plugins must use
documented extension APIs and must not require modifications to core
files. Plugins may add blocks to CMS-authored public pages, but they do
not own public pages or public page routes.

## Rationale

The required feature set spans both frontend and backend. A formal
plugin contract is necessary to make installation, updates, and
long-term compatibility manageable.

## Consequences

### Positive Consequences

-   Optional features can be installed independently.
-   Core can remain focused on shared platform capabilities.
-   Plugin ownership can be reflected in code, database, and storage.

### Negative Consequences / Trade-offs

-   Plugin API compatibility becomes a long-term responsibility.
-   Third-party PHP plugins execute with the application's privileges.

### Neutral Consequences

-   The first release can support a deliberately small set of extension
    points and expand them as real plugin needs emerge.

## Implementation Notes

Define a plugin manifest and lifecycle states such as discovered,
installed, enabled, disabled, and failed. Provide explicit registration
mechanisms for API routes, services, navigation, permissions,
migrations, frontend assets, and block types. Public-page blocks use the
dedicated contract in ADR 023. Backend plugin routes are API endpoints
and must not claim public page paths.

## Security Considerations

Treat PHP plugins as trusted code, not sandboxed extensions. Require
trusted package provenance and signatures for distribution. Validate
plugin identifiers and paths, and enforce backend authorization for
plugin endpoints.

## Open Questions

-   [ ] Which extension points are required for the first release?
-   [ ] Will plugins be allowed to depend on other plugins?

## References

-   010_plugin_package_structure.md
-   011_plugin_backend_extension_api.md
-   012_plugin_frontend_extension_api.md
-   013_plugin_lifecycle_and_dependencies.md
-   023_block_type_and_plugin_extension_contract.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
