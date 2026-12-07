# ADR 019: Persistent Installation Storage

-   **Number:** 019
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [020_backup_and_restore_strategy.md](./020_backup_and_restore_strategy.md)

## Context

Each installation accumulates durable data and files: uploaded
documents, page media, event photos, and plugin-specific files. Page
records and revisions are relational application data and are stored in
the database as described in ADR 022. Files must survive core and
plugin code updates and be easy to back up. Ownership should be clear.

## Decision Drivers

-   Separate durable installation data from replaceable application
    code.
-   Ensure updates never overwrite user content or installation
    configuration.
-   Make plugin file ownership obvious.
-   Allow storage implementation to evolve later.

## Considered Options

### Option 1: Dedicated persistent storage tree

Keep installation data in a protected storage directory, divided into
core and plugin-owned namespaces.

**Advantages:**

-   Clear ownership.
-   Easy to back up.
-   Independent of release packages.

**Disadvantages:**

-   Requires a storage API and path policy.

### Option 2: Uploads inside plugin code directories

Let each plugin store files alongside its executable code.

**Advantages:**

-   Simple local paths.

**Disadvantages:**

-   Plugin updates may overwrite or delete data.
-   Backups are harder to scope.

### Option 3: All files in one flat uploads directory

Store all user files together with metadata in the database.

**Advantages:**

-   Simple initial implementation.

**Disadvantages:**

-   Weak ownership boundaries and difficult cleanup or backup selection.

## Decision

Provide a dedicated persistent storage area outside replaceable release
contents. Organize it into core-owned and plugin-owned namespaces, for
example `storage/core/` and `storage/plugins/<plugin-id>/`.
Configuration containing installation-specific secrets is also protected
from package replacement and should be outside the public document root
where hosting permits.

## Rationale

The separation makes the key invariant enforceable: application code is
replaceable, installation data is durable. Namespaced directories make
ownership and backup scope easy to understand.

## Consequences

### Positive Consequences

-   Updates can replace code without touching user files.
-   Plugin storage ownership is explicit.
-   Backups can include configuration and storage independently of
    application packages.

### Negative Consequences / Trade-offs

-   The installer must provision and permission storage directories.
-   Plugins need a stable storage abstraction rather than hard-coded
    paths.

### Neutral Consequences

-   A storage adapter can later support alternative backends such as
    object storage, WebDAV, or S3-compatible services.

## Implementation Notes

Expose a CMS storage API that gives each plugin access only to its own
logical namespace. Store file metadata, ownership, MIME type, size,
checksum, and references in the database where appropriate. Do not let
plugins choose arbitrary filesystem paths. Keep private files outside
the document root; serve public files through controlled URLs or a
deliberate public storage area. Store page trees and page revisions in
the database; store uploaded media referenced by those pages in
persistent storage.

## Security Considerations

Normalize and validate paths, prevent traversal, generate server-side
filenames where appropriate, enforce upload limits, inspect file types,
and ensure uploaded files cannot execute as PHP. Apply access control to
private downloads.

## Open Questions

-   [ ] Should public assets use a separate public storage namespace or
    controlled download endpoints?
-   [ ] How should storage paths be mapped on hosts with a fixed
    document root?

## References

-   017_application_update_and_rollback_strategy.md
-   020_backup_and_restore_strategy.md
-   008_plugin_database_ownership.md
-   022_page_content_and_revision_lifecycle.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
