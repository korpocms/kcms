# ADR 015: Update Repository Architecture

-   **Number:** 015
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md)

## Context

Each installation should be able to check one or more update sources and
fetch deployable archives. The initial repository can be a simple
website serving machine-readable metadata and package files.
Administrators should be able to add additional sources.

## Decision Drivers

-   Support an official repository and organization-specific
    repositories.
-   Keep repository hosting simple.
-   Allow installations to discover available versions programmatically.
-   Separate repository configuration from the updater implementation.

## Considered Options

### Option 1: Static HTTP repository with manifest

Serve a machine-readable index and package archives over HTTPS.

**Advantages:** - E - a - s - y -\
- t - o -\
- h - o - s - t -\
- o - n -\
- s - t - a - t - i - c -\
- w - e - b -\
- i - n - f - r - a - s - t - r - u - c - t - u - r - e - ; -\
- s - i - m - p - l - e -\
- c - l - i - e - n - t -\
- i - m - p - l - e - m - e - n - t - a - t - i - o - n - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- a -\
- d - e - f - i - n - e - d -\
- m - e - t - a - d - a - t - a -\
- s - c - h - e - m - a -\
- a - n - d -\
- c - a - c - h - i - n - g - / - v - e - r - s - i - o - n -\
- p - o - l - i - c - y - .

### Option 2: Repository-specific API service

Run a dedicated service for package discovery and delivery.

**Advantages:** - C - a - n -\
- s - u - p - p - o - r - t -\
- r - i - c - h - e - r -\
- s - e - a - r - c - h -\
- a - n - d -\
- a - c - c - e - s - s -\
- c - o - n - t - r - o - l - .

**Disadvantages:** - M - o - r - e -\
- o - p - e - r - a - t - i - o - n - a - l -\
- c - o - m - p - l - e - x - i - t - y -\
- t - h - a - n -\
- r - e - q - u - i - r - e - d -\
- i - n - i - t - i - a - l - l - y - .

### Option 3: HTML page scraping

Parse a human-facing downloads page.

**Advantages:** - E - a - s - y -\
- t - o -\
- p - u - b - l - i - s - h -\
- m - a - n - u - a - l - l - y - .

**Disadvantages:** - F - r - a - g - i - l - e - , -\
- a - m - b - i - g - u - o - u - s - , -\
- a - n - d -\
- u - n - s - u - i - t - a - b - l - e -\
- a - s -\
- a -\
- m - a - c - h - i - n - e -\
- i - n - t - e - r - f - a - c - e - .

## Decision

Use an HTTP-based repository format with machine-readable metadata and
downloadable package archives. An installation can configure multiple
repository sources. The repository may initially be a static website;
HTML scraping is not part of the protocol.

## Rationale

A static repository is inexpensive and sufficient for version discovery
and archive delivery. A defined protocol allows additional repositories
without changing the package manager.

## Consequences

### Positive Consequences

-   Simple repository hosting.
-   Multiple independent update sources.
-   Clear separation between discovery and installation.

### Negative Consequences / Trade-offs

-   Repository metadata format and precedence rules must be specified.
-   Conflicting package IDs or versions across repositories need
    deterministic handling.

### Neutral Consequences

-   The exact manifest schema, pagination, and caching rules remain to
    be specified.

## Implementation Notes

Define a repository index containing repository identity and
package/version metadata, including download location, compatibility
requirements, and integrity information. Store configured sources per
installation and allow administrators to enable or disable them.

## Security Considerations

Use HTTPS, but do not treat transport security as package authenticity.
Verify package signatures independently. Validate repository URLs and
avoid server-side request forgery when fetching administrator-configured
sources.

## Open Questions

-   [ ] How are duplicate package IDs from multiple repositories
    prioritized?
-   [ ] Should repositories support authentication for private
    organizational packages?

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
