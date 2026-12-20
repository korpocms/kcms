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

**Advantages:**

-   Clear data boundary.
-   Avoids redundant application-code backups.
-   Supports package-based recovery.

**Disadvantages:**

-   Restore requires compatible core and plugin package versions.

### Option 2: Full filesystem image backup

Back up all application files and data together.

**Advantages:**

-   Straightforward point-in-time copy.

**Disadvantages:**

-   Larger backups and less explicit separation of code and data.

### Option 3: Database-only backup

Back up relational data and rely on filesystem copies separately.

**Advantages:**

-   Simple database operation.

**Disadvantages:**

-   Does not protect uploaded files, configuration, or plugin assets.

## Decision

Define the logical backup set as the database, installation
configuration/secrets, and the complete persistent storage tree.
Application code may be excluded because it is reproducible from
verified core and plugin packages, but backup metadata should record the
CMS and plugin versions needed for restoration.

### Creating backups

-   **On demand:** an administrator starts a backup in the
    administration area. The archive is built in steps by scheduled
    work (ADR 033) and downloaded through the API after a permission
    check.
-   **Not kept on the server:** the archive is deleted once it has been
    downloaded, and after 24 hours at the latest, as an expiring row
    (ADR 033). There are no scheduled backups stored on the server:
    they would not survive the loss of the server, and they would keep
    personal data in the document root behind a deny rule (ADR 025).
-   **Host backups:** the documentation points administrators to their
    host's own backups for disaster recovery. The downloaded archive is
    the association's own portable copy and the basis for restoring
    into a fresh installation.
-   **Release:** backups are not part of the first development release
    (ADR 001).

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

-   [x] Should backup creation be built into the CMS or delegated to
    hosting cron and external tools? Built in as a download on demand
    that is not kept on the server; host backups cover disaster
    recovery (see Creating backups).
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
  2026-12-20              Create backups as a     Project stakeholders
                          download on demand

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
