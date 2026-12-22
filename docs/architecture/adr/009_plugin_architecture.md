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

**Deferred:** The implementation of this decision was removed on
2026-12-21. It returns once the plugin boundary is redesigned for typed
failures instead of exceptions.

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

**Advantages:**

-   Supports the required extensibility coherently.

**Disadvantages:**

-   Requires careful API design and compatibility policy.

### Option 2: Copy modifications into core

Customize installations by editing core files.

**Advantages:**

-   Simple for one-off changes.

**Disadvantages:**

-   Updates become difficult and changes are not independently
    packageable.

### Option 3: Frontend-only plugins

Allow UI extensions but no backend or schema contribution.

**Advantages:**

-   Simpler security and runtime model.

**Disadvantages:**

-   Insufficient for plugins that need tables, APIs, and business logic.

## Decision

Provide a first-class plugin system. Plugins are separately packaged
modules that can declare compatibility, dependencies, backend
integration, application frontend bundles, block types, migrations,
permissions, navigation, and plugin-owned storage. Plugins must use
documented extension APIs and must not require modifications to core
files. Plugins may add blocks to CMS-authored public pages, but they do
not own public pages or public page routes.

Installed plugins live in a dedicated plugin directory of the
installation. The core discovers them there and registers enabled
plugins for the current execution cycle through the extension API
defined in ADR 011. Plugin code is not part of the first-party module
graph defined in ADR 001: the first-party architecture rules do not
apply to it. Instead, plugins conform to the plugin contract formed by
the package structure (ADR 010) and the backend and frontend extension
APIs (ADRs 011 and 012).

PHP plugin code runs in the application process with full application
privileges. The extension API is a support and compatibility boundary,
not a security boundary. Trust is established through package
provenance: trusted repositories, mandatory signature verification, and
the ability to revoke a released plugin version.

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

### Trust Model

Nothing prevents in-process PHP code from calling internal core classes
or accessing the database, filesystem, or network directly. The project
supports only behavior that goes through the extension API; it does not
claim to contain plugins that bypass it. Isolation would require running
plugin code out of process or in a sandboxed runtime, which conflicts
with the shared-hosting constraints in ADR 005.

The following controls follow from this trust model:

-   **Provenance:** install plugins only from trusted repository sources
    and verify package signatures before extraction (ADRs 015 and 016).
    A signing framework with built-in key rotation, revocation, and
    rollback protection, such as The Update Framework (TUF), should be
    evaluated for ADR 016.
-   **Revocation:** repository metadata can mark a released plugin
    version as revoked. An instance disables a revoked plugin on its
    next update check and informs administrators.
-   **Declared capabilities:** the manifest declares what a plugin uses,
    such as storage, outgoing network access, API routes, and blocks.
    Administrators see these declarations before installation. The
    plugin context may refuse to provide undeclared services. This
    makes plugin behavior transparent and catches mistakes; it does not
    stop malicious code.
-   **Publisher account security:** repository operators must protect
    publishing accounts and signing keys. Compromised publisher accounts,
    not broken cryptography, are the common cause of malicious plugin
    updates.
-   **Plugin-side conformance:** checks that a plugin uses only the
    extension API belong in plugin development tooling and package
    validation, not in the first-party architecture tests.

### Prior Art

Established PHP CMSs use the same in-process trust model and focus their
controls on provenance and response:

-   **WordPress:** plugins are fully trusted PHP with unrestricted hook
    access. Protection is ecosystem-level: an initial manual review of
    directory submissions, the plugins team's ability to close plugins
    and push forced security updates, and signature checks for core
    updates but not for plugins. Malicious updates have been published
    through compromised developer accounts.
-   **Drupal:** modules are fully trusted. A security team publishes
    advisories for covered contributed modules. Automatic updates use
    TUF through a PHP implementation (PHP-TUF) and a signing service.
-   **Joomla:** extensions are fully trusted; update metadata has moved
    to TUF.
-   **Nextcloud:** apps are trusted PHP, but app-store apps must be
    signed with certificates issued by Nextcloud, and instances run
    integrity checks that report modified files.

Platforms that isolate extension code run it outside the host process
(for example Shopify apps over APIs and webhooks, or Grafana backend
plugins as separate processes) or in a sandboxed runtime (for example
Figma plugins or browser extensions with permission manifests). Neither
approach is available on ordinary PHP shared hosting.

These prior-art notes were compiled from memory on 2026-12-07. Verify
them against current sources before accepting this ADR.

## Open Questions

-   [x] Which extension points are required for the first release?
    Exactly those of ADRs 011 and 012: API routes, permissions,
    navigation, migrations, and application routes, plus the services
    of the plugin context. Block types and block editor components
    (ADR 023) follow with the block-based page editor, which is not part
    of the first development versions.
    Scheduled jobs (ADR 033), mail (ADR 031), and event listeners are
    opened to plugins only when a concrete plugin needs them.
-   [x] Will plugins be allowed to depend on other plugins? Not in the
    first release (PRD 002). A manifest that declares another plugin as
    a dependency fails validation. Supporting such dependencies later
    requires a new manifest format (ADR 010) and an ADR. Plugins may
    still share core contracts, such as member or file IDs.

## References

-   005_shared_hosting_deployment_architecture.md
-   010_plugin_package_structure.md
-   011_plugin_backend_extension_api.md
-   012_plugin_frontend_extension_api.md
-   013_plugin_lifecycle_and_dependencies.md
-   015_update_repository_architecture.md
-   016_package_integrity_and_signature_verification.md
-   023_block_type_and_plugin_extension_contract.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Mark the implementation Project stakeholders
                          as deferred
  2026-12-20              Fix the extension       Project stakeholders
                          points of the first
                          release; reject plugin
                          dependencies; postpone
                          plugin blocks
  2026-12-07              Place plugins outside   Project stakeholders
                          the first-party module
                          graph; record trust
                          model and prior art
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
