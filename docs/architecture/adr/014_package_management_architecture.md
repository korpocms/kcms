# ADR 014: Package Management Architecture

-   **Number:** 014
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [010_plugin_package_structure.md](./010_plugin_package_structure.md);
    [015_update_repository_architecture.md](./015_update_repository_architecture.md);
    [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md)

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

**Advantages:** - C - o - n - s - i - s - t - e - n - t -\
- h - a - n - d - l - i - n - g -\
- o - f -\
- c - o - r - e -\
- a - n - d -\
- p - l - u - g - i - n - s - ; -\
- e - x - t - e - n - s - i - b - l - e -\
- t - o -\
- f - u - t - u - r - e -\
- p - a - c - k - a - g - e -\
- t - y - p - e - s - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- a -\
- p - a - c - k - a - g - e -\
- m - o - d - e - l -\
- a - n - d -\
- c - l - e - a - r -\
- l - i - f - e - c - y - c - l - e -\
- c - o - n - t - r - a - c - t - s - .

### Option 2: Separate core updater and plugin installer

Implement independent mechanisms for each.

**Advantages:** - C - a - n -\
- b - e -\
- s - i - m - p - l - e - r -\
- f - o - r -\
- t - h - e -\
- f - i - r - s - t -\
- i - n - d - i - v - i - d - u - a - l -\
- f - e - a - t - u - r - e - .

**Disadvantages:** - D - u - p - l - i - c - a - t - e - s -\
- s - e - c - u - r - i - t - y - - - s - e - n - s - i - t - i - v - e
-\
- l - o - g - i - c -\
- a - n - d -\
- c - r - e - a - t - e - s -\
- i - n - c - o - n - s - i - s - t - e - n - t -\
- b - e - h - a - v - i - o - r - .

### Option 3: Manual archive installation

Administrators upload and extract archives themselves.

**Advantages:** - M - i - n - i - m - a - l -\
- a - u - t - o - m - a - t - i - o - n - .

**Disadvantages:** - E - r - r - o - r - - - p - r - o - n - e -\
- a - n - d -\
- u - n - s - u - i - t - a - b - l - e -\
- f - o - r -\
- r - e - l - i - a - b - l - e -\
- s - e - l - f - - - u - p - d - a - t - e - s - .

## Decision

Build a generic package-management subsystem used by both CMS core
releases and plugins. Package types may have different installation
hooks, but they share repository discovery, manifest parsing,
compatibility checks, integrity verification, download, staging, and
audit logging.

## Rationale

A common package pipeline reduces duplicated code and ensures core and
plugin packages receive consistent security and lifecycle treatment.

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

## Security Considerations

Treat archives and manifests as untrusted input until verified. Prevent
path traversal, enforce size limits, verify signatures, and restrict
package installation to authorized administrators.

## Open Questions

-   [ ] Should package management support themes or language packs
    later?
-   [ ] What is the minimum viable dependency resolver?

## References

-   015_update_repository_architecture.md
-   016_package_integrity_and_signature_verification.md
-   017_application_update_and_rollback_strategy.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
