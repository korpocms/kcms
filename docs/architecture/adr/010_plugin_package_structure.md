# ADR 010: Plugin Package Structure

-   **Number:** 010
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md)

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

**Advantages:** - E - a - s - y -\
- t - o -\
- d - i - s - t - r - i - b - u - t - e -\
- a - n - d -\
- i - n - s - p - e - c - t - ; -\
- s - u - i - t - a - b - l - e -\
- f - o - r -\
- s - h - a - r - e - d -\
- h - o - s - t - i - n - g - ; -\
- s - u - p - p - o - r - t - s -\
- p - r - e - b - u - i - l - t -\
- f - r - o - n - t - e - n - d -\
- b - u - n - d - l - e - s - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- a -\
- s - t - a - b - l - e -\
- p - a - c - k - a - g - e -\
- s - p - e - c - i - f - i - c - a - t - i - o - n -\
- a - n - d -\
- v - a - l - i - d - a - t - i - o - n -\
- r - u - l - e - s - .

### Option 2: Unstructured ZIP

Allow arbitrary files to be copied into installation directories.

**Advantages:** - M - i - n - i - m - a - l -\
- p - a - c - k - a - g - i - n - g -\
- r - u - l - e - s - .

**Disadvantages:** - D - i - f - f - i - c - u - l - t -\
- t - o -\
- v - a - l - i - d - a - t - e - , -\
- u - p - d - a - t - e - , -\
- a - n - d -\
- s - a - f - e - l - y -\
- u - n - i - n - s - t - a - l - l - .

### Option 3: Install from source repository

Fetch source and build on the target installation.

**Advantages:** - F - l - e - x - i - b - l - e -\
- f - o - r -\
- d - e - v - e - l - o - p - e - r - s - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- b - u - i - l - d -\
- t - o - o - l - s -\
- a - n - d -\
- n - e - t - w - o - r - k - / - d - e - p - e - n - d - e - n - c - y
-\
- a - c - c - e - s - s -\
- o - n -\
- s - h - a - r - e - d -\
- h - o - s - t - i - n - g - .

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
publisher, supported CMS and PHP versions, dependencies, and declared
extension capabilities. Reserve conventional directories for backend,
frontend, migrations, and assets. Reject path traversal and unexpected
protected paths during extraction.

## Security Considerations

Validate archive entries, reject absolute paths and traversal sequences,
limit extraction size, verify package signatures and hashes, and never
trust manifest metadata as a substitute for authorization.

## Open Questions

-   [ ] Should plugin packages include Composer dependencies or declare
    dependencies resolved by the installation?
-   [ ] What package manifest schema versioning strategy should be used?

## References

-   014_package_management_architecture.md
-   016_package_integrity_and_signature_verification.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
