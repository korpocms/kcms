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

**Advantages:**

-   Easy to host on static web infrastructure.
-   Simple client implementation.

**Disadvantages:**

-   Requires a defined metadata schema and caching/version policy.

### Option 2: Repository-specific API service

Run a dedicated service for package discovery and delivery.

**Advantages:**

-   Can support richer search and access control.

**Disadvantages:**

-   More operational complexity than required initially.

### Option 3: HTML page scraping

Parse a human-facing downloads page.

**Advantages:**

-   Easy to publish manually.

**Disadvantages:**

-   Fragile, ambiguous, and unsuitable as a machine interface.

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
sources. Repository requests go through the core networking module,
whose loopback and private-address guard (ADR 024) provides this
protection.

## Open Questions

-   [ ] How are duplicate package IDs from multiple repositories
    prioritized?
-   [ ] Should repositories support authentication for private
    organizational packages?

## References

-   014_package_management_architecture.md
-   016_package_integrity_and_signature_verification.md
-   024_no_loopback_requests.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-07              Use the networking      Project stakeholders
                          guard from ADR 024 for
                          SSRF protection
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
