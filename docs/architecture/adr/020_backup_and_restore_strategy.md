# ADR 020: Backup and Restore Strategy

-   **Number:** 020
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md)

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

### Large and interrupted backups

-   **Tar format:** the archive is an uncompressed tar file, which each
    step extends by appending. A ZIP archive keeps its directory at the
    end and is rewritten when entries are added. Only the database dump
    inside the archive is compressed; media files already are.
-   **Checkpoints:** a job row records the current file, the byte
    offset within it, and the archive length at the last checkpoint.
    Large files are copied in chunks. A step that is cut off is
    repeated: the next step truncates the archive to the last
    checkpoint and continues. A job without progress for a day is
    abandoned, and its partial archive expires (ADR 033).
-   **Consistency:** the database is dumped first, in one step and one
    transaction with a consistent snapshot. If the dump does not fit
    into one step, the backup fails with a clear message rather than
    produce an inconsistent dump. Files follow in later steps; files
    deleted in the meantime are skipped, and files added in the
    meantime are not referenced by the dump.
-   **Changed files:** a file that is replaced or deleted after the dump
    would leave the archive with other bytes than the dump describes, or
    none. Features that replace or delete files in place refuse to do so
    while a backup runs; the Dateiablage asks its `MaintenanceLock` port,
    which `app` implements with the backup job, and answers
    `MaintenanceInProgress` (ADR 040). Adding files, renaming, and
    moving stay allowed.
-   **Resumable download:** the download supports HTTP range requests,
    so an interrupted download can continue.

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
-   [x] How will large file collections and interrupted backups be
    handled? Through a tar archive built in checkpointed steps, a
    database dump in one consistent transaction, and a resumable
    download (see Large and interrupted backups).
-   [ ] Should the CMS support remote backup destinations in the first
    release? Postponed: they are not part of the first backup feature.
    The ADR that introduces them must decide the protocols (WebDAV is
    common, SFTP needs the rarely available `ssh2` extension),
    encryption with `sodium` before upload using a key only the
    association holds, where credentials are stored, and retention at
    the destination. Uploads use the networking module (ADR 024) and
    scheduled work (ADR 033).

## References

-   019_persistent_installation_storage.md
-   014_package_management_architecture.md
-   007_database_schema_and_migrations.md
-   022_page_content_and_revision_lifecycle.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-22              Refuse replacing and    Project stakeholders
                          deleting files in the
                          Dateiablage while a
                          backup runs, through a
                          `MaintenanceLock` port

  2026-12-21              Build backups as tar    Project stakeholders
                          archives in
                          checkpointed steps;
                          postpone remote
                          destinations

  2026-12-20              Create backups as a     Project stakeholders
                          download on demand

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
