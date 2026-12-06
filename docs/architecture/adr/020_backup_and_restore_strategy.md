# ADR 020: Backup and Restore Strategy

-   **Number:** 020
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md)

## Context

An installation contains a database, configuration, uploaded content,
public-page revisions, public-page assets, event photos, and
plugin-owned files. Application code is distributed through core and
plugin packages and can be reconstructed, while installation data must
be preserved.

## Decision Drivers

-   Make backups comprehensive and understandable.
-   Separate durable data from replaceable code.
-   Support restoration to a fresh installation.
-   Include plugin-owned data and configuration.

## Considered Options

### Option 1: Database plus configuration and storage backup

Back up the database, protected configuration, and persistent storage;
reconstruct code from trusted packages.

**Advantages:** - C - l - e - a - r -\
- d - a - t - a -\
- b - o - u - n - d - a - r - y - ; -\
- a - v - o - i - d - s -\
- r - e - d - u - n - d - a - n - t -\
- a - p - p - l - i - c - a - t - i - o - n - - - c - o - d - e -\
- b - a - c - k - u - p - s - ; -\
- s - u - p - p - o - r - t - s -\
- p - a - c - k - a - g - e - - - b - a - s - e - d -\
- r - e - c - o - v - e - r - y - .

**Disadvantages:** - R - e - s - t - o - r - e -\
- r - e - q - u - i - r - e - s -\
- c - o - m - p - a - t - i - b - l - e -\
- c - o - r - e -\
- a - n - d -\
- p - l - u - g - i - n -\
- p - a - c - k - a - g - e -\
- v - e - r - s - i - o - n - s - .

### Option 2: Full filesystem image backup

Back up all application files and data together.

**Advantages:** - S - t - r - a - i - g - h - t - f - o - r - w - a -
r - d -\
- p - o - i - n - t - - - i - n - - - t - i - m - e -\
- c - o - p - y - .

**Disadvantages:** - L - a - r - g - e - r -\
- b - a - c - k - u - p - s -\
- a - n - d -\
- l - e - s - s -\
- e - x - p - l - i - c - i - t -\
- s - e - p - a - r - a - t - i - o - n -\
- o - f -\
- c - o - d - e -\
- a - n - d -\
- d - a - t - a - .

### Option 3: Database-only backup

Back up relational data and rely on filesystem copies separately.

**Advantages:** - S - i - m - p - l - e -\
- d - a - t - a - b - a - s - e -\
- o - p - e - r - a - t - i - o - n - .

**Disadvantages:** - D - o - e - s -\
- n - o - t -\
- p - r - o - t - e - c - t -\
- u - p - l - o - a - d - e - d -\
- f - i - l - e - s - , -\
- c - o - n - f - i - g - u - r - a - t - i - o - n - , -\
- o - r -\
- p - l - u - g - i - n -\
- a - s - s - e - t - s - .

## Decision

Define the logical backup set as the database, installation
configuration/secrets, and the complete persistent storage tree.
Application code may be excluded because it is reproducible from
verified core and plugin packages, but backup metadata should record the
CMS and plugin versions needed for restoration.

## Rationale

This reflects the separation between replaceable code and durable
installation state while keeping backups compact and recoverable.

## Consequences

### Positive Consequences

-   Clear and predictable backup scope.
-   Plugin-owned files are included through the storage tree.
-   Code can be restored from package repositories.

### Negative Consequences / Trade-offs

-   Restoration depends on package availability and version
    compatibility.
-   Database and filesystem snapshots must be coordinated for
    consistency.

### Neutral Consequences

-   A full-instance backup option may still be useful for hosting-level
    disaster recovery.

## Implementation Notes

Provide a backup manifest containing installation version, enabled
plugin IDs and versions, database platform/version, and backup
timestamp. Include database dump, protected configuration, and all
persistent storage. This includes page identities, revisions, published
revision references, redirect records, navigation configuration, and
media assets. Document restore order and test restoration regularly.
Protect backup archives from public access. Per-page deletion exports
are a separate feature and should include the page's revisions, SEO
data, and referenced media.

## Security Considerations

Encrypt backups where feasible, restrict access, avoid exposing secrets
in backup manifests, and provide retention/deletion controls. Treat
backup archives as sensitive data.

## Open Questions

-   [ ] Should backup creation be built into the CMS or delegated to
    hosting cron and external tools?
-   [ ] How will large file collections and interrupted backups be
    handled?
-   [ ] Should the CMS support remote backup destinations in the first
    release?

## References

-   019_persistent_installation_storage.md
-   014_package_management_architecture.md
-   007_database_schema_and_migrations.md
-   022_page_content_and_revision_lifecycle.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
