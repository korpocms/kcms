# ADR 014: Package Management Architecture

-   **Number:** 014
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [010_plugin_package_structure.md](./010_plugin_package_structure.md);
    [015_update_repository_architecture.md](./015_update_repository_architecture.md);
    [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md);
    [025_installation_process.md](./025_installation_process.md)

## Context

The CMS needs to distribute and install core releases and plugins. Both
types require archive handling, metadata validation, integrity
verification, installation, migrations, and activation.

## Decision Drivers

-   Reuse infrastructure for core and plugin packages.
-   Support multiple repositories.
-   Validate packages before changing an installation.
-   Work without build tools on production shared hosting.

## Considered Options

### Option 1: Generic package manager

Define common package metadata, repository discovery, verification,
download, staging, and installation workflows.

**Advantages:**

-   Consistent handling of core and plugins.
-   Extensible to future package types.

**Disadvantages:**

-   Requires a package model and clear lifecycle contracts.

### Option 2: Separate core updater and plugin installer

Implement independent mechanisms for each.

**Advantages:**

-   Can be simpler for the first individual feature.

**Disadvantages:**

-   Duplicates security-sensitive logic and creates inconsistent
    behavior.

### Option 3: Manual archive installation

Administrators upload and extract archives themselves.

**Advantages:**

-   Minimal automation.

**Disadvantages:**

-   Error-prone and unsuitable for reliable self-updates.

## Decision

Build a generic package-management subsystem used by both CMS core
releases and plugins. Package types may have different installation
hooks, but they share repository discovery, manifest parsing,
compatibility checks, integrity verification, download, staging, and
audit logging.

### Archive format

All package types share one archive format:

-   **Container:** A ZIP archive.
-   **Flat layout:** The archive has no top-level folder. Only the
    updater and the installer (ADR 025) extract packages.
-   **Manifest:** A file named `kcms-package.json` at the archive root
    describes the package. It contains at least a format version,
    package identity, type, version, and requirements. Package types
    may add fields, such as the plugin metadata in ADR 010.
-   **Role directories:** All other content sits in directories named
    by role, not by target path. Core packages use `backend/` for code
    that must never be web-accessible and `public/` for web root files.
    Plugin packages use the directories reserved in ADR 010. The
    installer and updater decide where each role goes on a host.
-   **No installation data:** Packages never contain persistent
    storage, installation configuration, or other installation-owned
    files (ADR 019).

A core manifest looks like this:

```json
{
  "format": 1,
  "id": "kcms-core",
  "type": "core",
  "version": "1.2.0",
  "requires": { "php": ">=8.5" }
}
```

The manifest is not a source of trust; trust comes from the signed
repository index (ADR 016). Its identity, type, version, and
requirements must match the index entry exactly, otherwise the package
is rejected.

## Rationale

A common package pipeline reduces duplicated code and ensures core and
plugin packages receive consistent security and lifecycle treatment.

**ZIP:** ADR 010 already chose ZIP for plugins, and one format keeps
one pipeline. ZIP allows random access, so the manifest and every entry
can be checked before anything is extracted. `ext-zip` is assumed on
target hosts (ADR 005). A `.tar.gz` would need `ext-phar` or a custom
reader and must be read sequentially.

**Flat layout:** A top-level folder protects people who extract an
archive by hand. With the installer from ADR 025, no person extracts
packages, so a folder would only add a prefix that every consumer has
to strip.

**Role directories:** Hosts differ in where code and web root files may
go (ADR 025). An archive that mirrors one target layout fits only one
kind of host; role directories let the installer and updater map each
role to the host's layout.

**Manifest checked against the index:** Comparing both catches a
correctly signed archive that is listed under the wrong entry, and
keeps the package self-describing for installation hooks and future
fields such as a file list.

## Consequences

### Positive Consequences

-   One trusted installation pipeline.
-   Multiple package types and repositories can be supported.
-   Consistent validation and diagnostics.

### Negative Consequences / Trade-offs

-   The generic package model requires careful scope control.
-   Different package types still need specialized activation and
    migration behavior.

### Neutral Consequences

-   The initial supported package types are CMS core and plugins.

## Implementation Notes

Define package identity, type, version, compatibility, dependencies,
archive format, and publisher metadata. Keep repository transport
separate from package installation. Provide dry-run or preflight
validation where practical.

-   Build archives reproducibly: sorted entries, timestamps fixed to
    the source commit time, and no extra file attributes. The same
    source then yields the same digest.
-   Leave tests, tool configuration, and development dependencies out
    of packages.
-   Keep room in the manifest for an optional file list with hashes,
    which the in-place update fallback of ADR 017 may need.

## Security Considerations

Treat archives and manifests as untrusted input until verified. Prevent
path traversal, enforce size limits, verify signatures, and restrict
package installation to authorized administrators.

Before extracting, check every archive entry and reject the package
when any entry:

-   Has an absolute path, a `..` segment, or a backslash.
-   Is a symbolic link.
-   Sits at the root other than the manifest, or outside the role
    directories of its package type.
-   Differs from another entry only in letter case.

Also enforce limits on total extracted size, number of entries, and
compression ratio to reject archive bombs.

## Open Questions

-   [ ] Should package management support themes or language packs
    later?
-   [ ] What is the minimum viable dependency resolver?

## References

-   015_update_repository_architecture.md
-   016_package_integrity_and_signature_verification.md
-   017_application_update_and_rollback_strategy.md
-   019_persistent_installation_storage.md
-   025_installation_process.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-19              Define the shared       Project stakeholders
                          archive format

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
