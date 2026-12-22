# ADR 010: Plugin Package Structure

-   **Number:** 010
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md)

**Deferred:** The implementation of this decision was removed on
2026-12-21. It returns once the plugin boundary is redesigned for typed
failures instead of exceptions.

## Context

Plugins need a consistent distributable structure containing metadata,
backend code, frontend bundles, migrations, and assets. The package
manager must be able to inspect and validate a plugin before
installation.

## Decision Drivers

-   Make packages self-describing.
-   Support automated validation and compatibility checks.
-   Separate backend, frontend, migration, and asset concerns.
-   Keep production installation independent of build tools.

## Considered Options

### Option 1: Manifest-driven structured archive

Use a ZIP package with a manifest and conventional directories.

**Advantages:**

-   Easy to distribute and inspect.
-   Suitable for shared hosting.
-   Supports prebuilt frontend bundles.

**Disadvantages:**

-   Requires a stable package specification and validation rules.

### Option 2: Unstructured ZIP

Allow arbitrary files to be copied into installation directories.

**Advantages:**

-   Minimal packaging rules.

**Disadvantages:**

-   Difficult to validate, update, and safely uninstall.

### Option 3: Install from source repository

Fetch source and build on the target installation.

**Advantages:**

-   Flexible for developers.

**Disadvantages:**

-   Requires build tools and network/dependency access on shared
    hosting.

## Decision

Use a manifest-driven archive package for plugins. A package contains
metadata plus clearly separated backend code, prebuilt frontend assets,
migrations, and static assets. Production installations do not build
plugin frontend code.

## Rationale

A structured archive supports the target deployment environment and
provides the package manager with enough metadata to validate and
install a plugin deterministically.

## Consequences

### Positive Consequences

-   Consistent package layout.
-   No Node.js build requirement on production hosting.
-   Package contents can be validated before installation.

### Negative Consequences / Trade-offs

-   Package format and manifest schema require versioning.
-   Plugin developers need a release build process.

### Neutral Consequences

-   ZIP is the initial archive format; the package manager should avoid
    unnecessarily coupling its internal model to one archive format.

## Implementation Notes

Define a required manifest with plugin ID, display name, version,
publisher, required PHP and contract versions (ADR 014), and declared
extension capabilities. Reserve conventional directories for backend,
frontend, migrations, and assets. Reject path traversal and unexpected
protected paths during extraction.

The shared archive format, the manifest file `kcms-package.json`, and
the entry validation rules are defined in ADR 014. The plugin manifest
extends that common manifest with the plugin fields above, and the
reserved directories are the plugin type's role directories.

Latte templates are backend code. They live in the backend directory
next to their state classes, like first-party views (ADR 028), not in
the assets directory. Packages never bundle Latte themselves.

Plugins bundle their Composer dependencies in the backend directory,
because shared hosting has no Composer (ADR 005). The plugin build
prefixes the namespaces of bundled libraries, for example with
PHP-Scoper, so that each plugin has a private copy that cannot collide
with the core or another plugin in PHP's single class namespace. The
contract package and the interface packages its types use are provided
by the core and are never bundled. The project provides a plugin build
template that does the scoping; checking it is plugin-side tooling
(ADR 009).

The manifest is versioned strictly through its `format` integer, which
covers the common and the plugin fields. Every schema change raises it,
including a new optional field. The core accepts every format it knows,
rejects unknown fields, and rejects a higher format with the message
that the package requires a newer CMS. Each format has a published JSON
Schema that the plugin build validates against. Ignoring unknown fields
is not an option: administrators approve the declared capabilities
(ADR 009), and an older core must not show them an incomplete list.

### Manifest Format 1 (proposed overnight, pending review)

```json
{
  "format": 1,
  "id": "example",
  "type": "plugin",
  "version": "0.1.0",
  "name": "Example",
  "publisher": "KCMS project",
  "requires": { "php": ">=8.5", "contract": "^0.1", "extensions": [] },
  "backend": {
    "entry": "KcmsPlugin\\Example\\ExamplePlugin",
    "autoload": "backend/src",
    "migrations": { "directory": "backend/migrations", "namespace": "KcmsPlugin\\Example\\Migrations" }
  },
  "frontend": { "entry": "index.js" }
}
```

-   The ID is lower case letters and digits with single hyphens, at most
    32 characters. Its classes live in `KcmsPlugin\<Name>\`, where
    `<Name>` is the ID in studly case; the entry class and the migration
    namespace must lie in it.
-   `backend.autoload` is a PSR-4 directory for that namespace. Paths
    are relative, inside `backend/`, without `..` or backslashes, and
    must not leave the plugin directory through a link.
-   `requires.extensions`, `backend.migrations`, and `frontend` are
    optional. `frontend.entry` is relative to `frontend/`.
-   `dependencies` and `requires.plugins` are rejected with the message
    that plugins cannot depend on other plugins (ADR 009). Declared
    capabilities are not part of format 1.

## Security Considerations

Validate archive entries, reject absolute paths and traversal sequences,
limit extraction size, verify package signatures and hashes, and never
trust manifest metadata as a substitute for authorization.

## Open Questions

-   [x] Should plugin packages include Composer dependencies or declare
    dependencies resolved by the installation? Include them, with
    prefixed namespaces (see Implementation Notes). Resolving them on
    the installation would require Composer on shared hosting.
-   [x] What package manifest schema versioning strategy should be used?
    A strict `format` integer that every schema change raises (see
    Implementation Notes).

## References

-   014_package_management_architecture.md
-   016_package_integrity_and_signature_verification.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Mark the implementation Project stakeholders
                          as deferred
  2026-12-21              Define manifest format  Project stakeholders
                          1 (proposed overnight,
                          pending review)
  2026-12-20              Version the manifest    Project stakeholders
                          strictly
  2026-12-20              Bundle scoped Composer  Project stakeholders
                          dependencies
  2026-12-20              Require contract        Project stakeholders
                          versions instead of CMS
                          versions
  2026-12-20              Place templates in      Project stakeholders
                          backend code
  2026-12-19              Refer to the shared     Project stakeholders
                          archive format in
                          ADR 014

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
