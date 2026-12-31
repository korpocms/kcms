# ADR 040: File Sharing and Directory Access

-   **Number:** 040
-   **Status:** Proposed
-   **Date:** 2026-12-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [020_backup_and_restore_strategy.md](./020_backup_and_restore_strategy.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [033_scheduled_work.md](./033_scheduled_work.md);
    [036_groups_and_object_access.md](./036_groups_and_object_access.md);
    [037_typed_failures_instead_of_exceptions.md](./037_typed_failures_instead_of_exceptions.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md);
    [044_text_matching_on_shared_hosting.md](./044_text_matching_on_shared_hosting.md);
    [052_files_over_webdav.md](./052_files_over_webdav.md)

## Context

PRD 009 asks for a Dateiablage: internal directories and files that
positions and statuses share, so that files move with an office from
one semester to the next. ADR 036 defines how a feature grants access
to its objects through groups, but leaves open what an object is, how
grants on nested objects combine, and who may change them. ADR 019
planned a `Files` feature for media of pages and events, delivered
publicly, with a core `Storage` module for the bytes; neither exists
yet.

Directories nest. A rule for nested grants has to answer, from one
directory alone, who can read it, and must not let a writer of a
subdirectory lock out the people above. Files must be stored on
shared hosting (ADR 005) without a long-running process, survive
updates (ADR 019), and fit into backups that run in steps (ADR 020).

## Decision Drivers

-   Access that follows positions and statuses, not people (PRD 009).
-   Who can read a directory is visible from the directory itself.
-   Office holders manage their own area without `files.manage`.
-   One place in the code decides access.
-   No dependency on other features (ADR 001); groups through ADR 036.
-   Plain files on disk that backups copy and a crash cannot corrupt.
-   Names that work on every operating system members download to.

## Considered Options

### Option 1: Grants per file

Every file and directory carries its own grants.

**Advantages:**

-   Finest control.

**Disadvantages:**

-   Nobody can tell what a group can read without looking at every
    file.
-   Offices hand over directories; per-file grants add work without a
    use case.

### Option 2: Dynamic permissions per directory

Each directory adds permissions such as `files.read.<id>` to the
catalog of ADR 027, which positions and statuses then tick.

**Advantages:**

-   Reuses the permission dialog of PRD 005.

**Disadvantages:**

-   The catalog is static and generated (ADR 027); it would grow with
    every directory and need cleanup on delete.
-   Every principal would carry a permission per directory.
-   Grants would live away from their object, against ADR 036.

### Option 3: Additive inheritance

A directory's effective grants are its own plus those of all its
ancestors.

**Advantages:**

-   Grant once at the top, and everything below follows.

**Disadvantages:**

-   A subdirectory cannot be narrower than its parent.
-   Who can read a directory depends on every ancestor; the side panel
    would have to compute and explain it.

### Option 4: Directory grants with a path rule

Only directories have grants. Reading needs read on every directory
from the root down; each directory's grants stand on their own.

**Advantages:**

-   A subdirectory can only narrow access, never widen it.
-   Each directory's grants are complete in themselves and can be shown
    as they are.
-   One recursive query reads all grants needed for a check.

**Disadvantages:**

-   Moving an item changes who sees it.
-   A reader of a subdirectory must also be granted every directory
    above.

## Decision

Adopt option 4 in a new feature `Files` with the UI name
"Dateiablage". The media feature planned in ADR 019 is renamed
`Media`; `Files` is internal and delivers nothing publicly.

### Nodes and grants

-   A node is a directory or a file. A node with no parent is a root.
-   Grants are rows `(directory, group, level)` with the level `read` or
    `write`; write includes read. Files have no grants.
-   Grantable groups are positions (`semesters.position:<id>`) and
    statuses (`members.status:<id>`) (ADR 036). The facade refuses
    member groups (`members.member:<id>`) and every reference
    `GroupDirectory` does not describe, with `UnknownGroup`.

### The path rule

-   **Read** on a node needs read on every directory from its root down
    to the node's directory, the node itself included if it is a
    directory.
-   **Write** on a node needs read along that path and write on the
    node's directory. Renaming, moving, or deleting a directory `D`
    needs write on `D`'s parent.
-   Grants do not inherit. Moving a node changes who sees it; that is
    intended, and `files.move.preview` reports the groups that gain and
    lose read before the move.
-   A new directory copies its parent's grants when it is created; a
    new root starts without grants.
-   Administrators and holders of `files.manage` pass every check.
-   `PathAccess` in the feature's domain is the only place that decides
    access. It is pure: it receives the grants along the path, the
    principal, and whether the principal is a manager, and returns
    `None`, `Read`, or `Write`.

### Who changes grants

-   A writer of `D` manages everything strictly below `D`: creating,
    uploading, renaming, moving, deleting, and the grants of `D`'s
    subdirectories.
-   `D`'s own grants are changed by writers of `D`'s parent.
-   Roots and their grants need `files.manage`. The feature's only other
    catalog permission, `files.webdav`, opens the Dateiablage on devices
    and changes no access (ADR 052).
-   Everyone who can read a directory sees its grants. Grants whose
    group is unknown to `GroupDirectory` are stale and shown only to
    those who may change them.
-   Setting grants replaces the whole set. A group the directory does
    not grant yet must be known to `GroupDirectory`; a stale grant may
    stay until someone removes it, so an editor can save without
    removing it first. A set that does not change is not logged.

This refines ADR 036, where "who may change grants is an ordinary
permission of that feature": in `Files` the grants of a directory are
guarded by write access on its parent.

### Groups that end

-   **Positions** are never deleted, only archived (PRD 005). Their
    grants stay in effect; the group picker does not offer archived
    positions.
-   **Statuses** can be deleted. `Members` calls its
    `StatusDeletionListener` extensions inside the deletion's
    transaction; the `app` workflow `FilesStatusDeletion` lends
    `files.manage` under `members.all.manage` (ADR 027) and calls
    `FilesFacade::revokeAll`, which implements `GroupGrants` of ADR 036.
    Each removed grant is written to the activity log.
-   Position grants use `positionsHeldOn(member, today)` of `Semesters`
    with the handover period of PRD 005, so outgoing and incoming
    holders both have access around the turn of the semester.

### Hidden and missing

A node the caller may not read answers like a missing one (ADR 039):
the business error of an unknown node in the API and `404` under
`/content/` (ADR 041). Lists leave such nodes out. Anonymous callers
get `401`.

### Storage

The feature owns its byte store in its `DataAccess` layer; there is no
core `Storage` module:

-   **Layout:** `storage/core/files/<ab>/<cd>/<id>` below the data
    directory (ADR 019), where `<ab>` and `<cd>` are the first two hex
    pairs of the node's UUID. The disk name is the node ID, without the
    original name or extension, so no upload can be executed. The two
    levels of at most 256 directories each keep every directory small,
    also on hosts that slow down with many entries.
-   **Writing:** an upload is moved to a temporary name in the target
    directory and renamed over the final name, so readers see either
    the old or the new file.
-   **Replacing** overwrites in place under the same ID; the last upload
    wins. There is no conflict detection and there are no versions.
-   **Deleting** is permanent. One transaction deletes the rows of the
    whole subtree, deepest first, and writes the activity entry; the
    bytes are deleted after the commit. Failures to delete bytes are
    logged, and a scheduled sweep (ADR 033) deletes files whose ID has
    no row.
-   **Media type** is detected with `finfo` from the content at upload,
    never taken from the client.
-   **Limits:** the host's `upload_max_filesize` and `post_max_size`
    limit a file; `files.list` returns the limit as `uploadLimit`, so
    the app shows it and refuses a larger file before sending it. A file
    above the limit that still arrives is answered with a plain `413`.
    There are no quotas. Uploads are refused with `InsufficientSpace`
    when less than 100 MiB would remain free; `files.usage` shows
    managers the size per root.

### Names

-   Names are stored as typed, in Unicode NFC.
-   Names are unique per directory, files and directories together,
    without regard to letter case: the key is the lower-cased NFC name,
    compared byte for byte, so `Bär` and `Bar` differ.
-   Refused with `InvalidName`: `\ / : * ? " < > |`, control
    characters, leading or trailing spaces, a trailing dot, `.` and
    `..`, more than 255 bytes in UTF-8, and the Windows reserved names
    `CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, and `LPT1` to `LPT9`,
    also with an extension.

### Conflicts

-   Uploads and moves take `onConflict`: `ask`, `replace`, or
    `keepBoth`. With `ask`, an existing name fails with `NameTaken` and
    the existing node's ID, and the app asks the user.
-   `keepBoth` numbers the new name before its extension:
    `Haushalt (2).xlsx`, then `(3)`, and so on.
-   `replace` on a move replaces a file of the same name; a directory
    is never replaced.
-   Moving a directory into itself or below itself fails with
    `MoveIntoOwnSubtree`.

### Backups

Replacing and deleting are refused with `MaintenanceInProgress` while
a backup runs, because a backup copies files after its database dump
(ADR 020). The feature asks its extension port `MaintenanceLock`,
which `app` implements; until backups exist it is never locked.
Uploading new files, creating directories, renaming, and moving stay
allowed: they only add rows and files that the dump does not reference,
or change rows only.

### Activity log

-   Deletions, replacements, moves, grant changes, and revocations are
    recorded with time, user, path, and details. Downloads, uploads,
    and renames are not.
-   Only `files.manage` reads the log.
-   Entries expire after a retention that `files.manage` sets, by
    default 12 months, through an expiring table of core `Scheduler`
    (ADR 033).

### Data model

| Table | Content |
| --- | --- |
| `files_node` | `id`, `parent_id` (null for roots), `kind` (`directory` or `file`), `name`, `name_key`, `media_type` and `size` for files, `created_by`, `created_at`, `updated_by`, `updated_at` |
| `files_grant` | `directory_id`, `group_ref`, `level`; primary key `(directory_id, group_ref)`, index on `group_ref` |
| `files_activity` | `id`, `occurred_at`, `user_ref`, `action`, `path`, `detail` (JSON), `expires_at` |
| `files_settings` | one row with `activity_retention_months` |

-   A unique index on the parent and `name_key` enforces unique names;
    roots use a generated column for the null parent. The node IDs are
    `VARCHAR(36)`, because MariaDB refuses a generated column over a
    `CHAR` column.
-   `parent_id` references `files_node` without `ON DELETE CASCADE`,
    because InnoDB stops cascading after 15 levels; the store deletes
    deepest first.
-   `files_grant` references its directory with `ON DELETE CASCADE`.
-   `group_ref` has no foreign key (ADR 036).
-   An access check reads the node, its ancestors, and their grants in
    one recursive query (`WITH RECURSIVE`, available in MariaDB 10.2
    and MySQL 8.0).

## Rationale

The path rule makes each directory's grants complete in themselves: the
side panel shows exactly the groups that may read, and the note "Wer
hier liest, muss auch den Elternordner lesen dürfen" explains the only
other condition. Copying grants on creation gives the convenience of
inheritance without its hidden effects. Guarding a directory's grants
with write on its parent lets office holders manage their area while
nobody below can lock out the people above. Per-file grants and
dynamic permissions were rejected because they scale with the number
of objects and hide who can read what.

Bytes under the node ID with a temporary name and a rename are safe on
every host without locks. Deleting rows first means a crash leaves at
worst orphaned bytes, which the sweep removes, never rows that point
to missing files.

## Consequences

### Positive Consequences

-   Files move with the office; nobody re-invites the next holder.
-   Access is decided in one pure, fully testable class.
-   The feature depends on no other feature; groups and names come
    through core `Security` and `app` ports.

### Negative Consequences / Trade-offs

-   Moving changes access, so the app must show the change first.
-   A group needs read on every directory above the one it uses.
-   No versions and no trash: a mistaken delete needs a backup.
-   Status deletion depends on `revokeAll`, since grants have no foreign
    key to their group.

### Neutral Consequences

-   Public media of pages and events are a separate feature, `Media`,
    with its own rules (ADR 019).
-   Files are delivered through `/content/files/` (ADR 041) and, to
    devices, read-only through `/dav/files/` (ADR 052); uploads
    use `multipart/form-data` (ADR 032).

## Implementation Notes

-   Facade methods return typed failures (ADR 037). Business errors
    with their own code: `NameTaken`, `InvalidName`,
    `MoveIntoOwnSubtree`, `MaintenanceInProgress`, `UnknownGroup`, and
    `InsufficientSpace`. A file too large for the host is the plain
    `413` of the HTTP layer, not a business error.
-   `NameTaken` carries the existing node's ID through the facade. The
    API answers with the code only, because problem details carry no
    extension fields (ADR 032); the app finds the node by its name in
    the listing it shows.
-   `files.upload` is the first upload operation. Its request is
    `multipart/form-data` with a JSON part `meta` and a part `file`; the
    spec generator hydrates `meta` like a JSON request body (ADR 029).
-   An upload with `onConflict: replace` keeps the file's ID, name,
    and creation, and stores the new bytes before it updates the row;
    the `replace` activity entry, with the path at that moment and the
    expiry from `files_settings`, is written in the same transaction as
    the row. Replacing a directory's name answers `NameTaken`.
    `MaintenanceInProgress` is business error code 5 of the API.
-   Extension ports, implemented in `App/Workflows`: `PersonNames` for
    the names of `created_by` and `updated_by`, and `MaintenanceLock`.
    `GroupDirectory` comes from core `Security`.
-   The side panel's counts cover what is directly in the directory and
    visible to the caller, like its list: files, readable
    subdirectories, and the total size of those files. A whole subtree
    would count what the caller may not see.
-   `setGrants` and `revokeAll` write the grants and their activity
    entries in one transaction. Inside an open transaction, such as
    that of deleting a status, DBAL nests it as a savepoint, so the
    outer transaction decides what is committed.
-   `grantsOf` and `revokeAll` of `GroupGrants` need `files.manage`:
    they show and change directories regardless of the caller's own
    access.
-   `files_activity` is declared as an expiring table; the orphan sweep
    is a scheduled job of the feature, `files.orphan-sweep`, weekly. It
    deletes stored files without a node that are older than one day,
    because an upload stores its bytes before it inserts its row.
-   Renaming, moving, and deleting check each item: read on its path
    and write on the directory it is in, or `files.manage` for a root.
    A move also needs write on the target. A directory refused for any
    item refuses the whole request.
-   `files.move.preview` compares, for each item, the groups that have a
    grant on every directory of its path before and after the move
    (for a moved directory, its own grants included). Groups that no
    longer exist are left out. `conflicts` lists the names the target
    already holds.
-   A move decides every name before it changes anything, so `ask`
    refuses the whole move. `replace` replaces only a file with a file;
    any other clash answers `NameTaken`. It asks the `MaintenanceLock`
    only if something is replaced, deletes the replaced row in the
    transaction of the move, and its bytes after the commit. Each item
    is moved in its own transaction with its `move` entry, whose detail
    holds the new path (`to`) and a replaced file's ID.
-   `files.delete.preview` and the `delete` entries count the whole
    subtrees, also what the caller may not see. Delete removes the rows
    one depth level per statement, deepest first, in one transaction
    with one `delete` entry per selected item.
-   `MoveIntoOwnSubtree` is business error code 7. Code 1
    (`UnknownDirectory`) also answers an unknown or hidden file.
-   `files.activity.list` returns 50 entries per page, newest first,
    with an opaque cursor of time and ID. Entries carry the person's
    name and a typed detail (counts, sizes, the new path, and the
    groups whose level changed with their names). Times are stored to
    the second, so entries of the same second have no defined order.
-   The retention (`files.settings.save`, 1 to 120 months) applies to
    entries written afterwards; existing entries keep their expiry.
-   `App/Workflows/FilesStatusDeletion` is the `StatusDeletionListener`
    of `Members`: it lends `files.manage` from `members.all.manage` and calls
    `revokeAll` for `members.status:<id>` inside the deletion's
    transaction.
-   The ETag of a file is derived from its ID, `updated_at`, and size,
    since replacing keeps the ID. Downloads and the entries of a listing
    carry the same one.
-   `PersonNames` names an account by its member record and else by
    the display name of its Access account, so an account without a
    member, such as the first administrator, still has a name. An
    unknown account is shown as "Unbekannt".

## Security Considerations

-   Every operation checks access in the facade through `PathAccess`;
    the frontend's `canWrite` is for display only.
-   Hidden nodes answer like missing ones; lists, counts, and previews
    never include them.
-   Disk names are server-generated IDs; client names never reach a
    filesystem path.
-   The media type comes from the content; delivery rules for inline
    display are in ADR 041.
-   Member grants are refused until their effect on handover is
    decided.

## Open Questions

-   [ ] Should members be grantable groups, for personal or project
    directories?
-   [ ] How does the backup feature take the `MaintenanceLock`, and how
    long may a lock last before it is considered stale?

## References

-   [PRD 009: Dateiablage](../../product/009_file_sharing.md)
-   [PRD 005: Member Administration](../../product/005_member_administration.md)
-   [036_groups_and_object_access.md](./036_groups_and_object_access.md)
-   [041_content_delivery_entry.md](./041_content_delivery_entry.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Add files.webdav for    Project stakeholders
                          reading over WebDAV
                          (ADR 052)
  2026-12-24              Rename members.manage   Project stakeholders
                          to members.all.manage
                          (ADR 036)
  2026-12-22              Initial proposal        Project stakeholders

  2026-12-22              Record the upload       Project stakeholders
                          limit in files.list,
                          the plain 413, the
                          VARCHAR node IDs, and
                          the multipart upload

  2026-12-22              Record how an upload    Project stakeholders
                          replaces a file and
                          logs it

  2026-12-22              Record what the side    Project stakeholders
                          panel counts, how
                          grants are replaced and
                          revoked, and who may
                          list and revoke them

  2026-12-22              Record how renames,     Project stakeholders
                          moves, and deletions
                          check and log, the
                          activity paging, the
                          retention range, and
                          the orphan sweep

  2026-12-23              Link the search of      Project stakeholders
                          files, which applies
                          PathAccess to all
                          folders once per
                          search (ADR 044)

  -----------------------------------------------------------------------
