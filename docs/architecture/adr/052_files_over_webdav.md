# ADR 052: Files over WebDAV

-   **Number:** 052
-   **Status:** Proposed
-   **Date:** 2026-12-31
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [037_typed_failures_instead_of_exceptions.md](./037_typed_failures_instead_of_exceptions.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md);
    [045_performance_measurement.md](./045_performance_measurement.md);
    [046_contacts_sync.md](./046_contacts_sync.md)

## Context

Members want to open the Dateiablage (PRD 009) in the file manager of
their computer or phone instead of the browser. Finder, Windows
Explorer, and DAVx5 can open a WebDAV address (RFC 4918) like a drive.
KCMS already speaks a part of WebDAV below `/dav/` and has a password
for each device (ADR 046), but that ADR left files out.

File managers send many requests on their own. They list folders again
and again, look for their own metadata files, and read files to show
previews. A typical shared host runs 5 PHP processes at a time and
offers only `.htaccess` (ADR 005), so a few open file managers could
take every process from the app.

We measured this with the Finder: opening a folder of 200 files sent
about 230 requests, about 200 of them for `._` companions, files in
which macOS keeps metadata and which do not exist here. When Apache
answers those itself, 29 requests reach PHP.

A download is the other cost. PHP sends the file, so one process is
taken for as long as the client needs to receive it.

## Decision Drivers

-   Runs on shared hosting, configured only through `.htaccess`
    (ADR 005).
-   Open file managers must not take the app offline.
-   The access to directories is decided in one place (ADR 040).
-   A fault or an ended access must not make a sync tool delete a
    member's copies.
-   Contacts and calendar sync stay as they are (ADR 046).

## Considered Options

### Option 1: No files over WebDAV

Files stay in the app.

**Advantages:**

-   No additional load and no additional way to the files.

**Disadvantages:**

-   Members open every file through the browser.

### Option 2: Read and write

**Advantages:**

-   Members edit files in place.

**Disadvantages:**

-   Needs locks, partial uploads, and answers to conflicts. PRD 009 asks
    the user about every conflict, which a file manager cannot.
-   A stolen device password could change and delete files.

### Option 3: Read-only

**Advantages:**

-   A small addition to the handler of ADR 046.
-   Contains no code that writes.

**Disadvantages:**

-   Changes still need the app.

## Decision

Adopt option 3.

### Permission

-   The permission `files.webdav` ("Dateiablage als Laufwerk") allows it.
    No other permission implies it, not even `files.manage`, and
    installation grants it to nobody. Administrators hold it like every
    permission (ADR 027).
-   It opens no directory. The grants and the path rule of ADR 040
    decide what a member sees. A holder of `files.manage` who also holds
    `files.webdav` sees everything.
-   The device passwords of ADR 046 are the login. **Every** device
    password of a holder opens the files, also one that was made for
    contacts only. There is no choice per device, because the owner
    decides in each app what it opens.

### Answers

The files are at `/dav/files/`, each at the path of its names:

| Request | Answer |
| --- | --- |
| `PROPFIND` with `Depth: 0` or `1` | `207` with name, type, size, last change, and `ETag` of what the member may read |
| `PROPFIND` with `infinity` or without `Depth` | `403` |
| `GET` or `HEAD` of a file | `200`, `206`, or `304`, as below `/content/files/` (ADR 041), always as a download |
| `GET` or `HEAD` of a directory | `405` |
| `OPTIONS` | what the address offers, without a login |
| Every other method | `403` |
| Missing, or not readable for the member | `404`, the same answer for both (ADR 039) |
| Without `files.webdav` | `403` |
| Unknown password, removed device, or blocked account | `401` |
| No free transfer slot | `503` with `Retry-After` |
| A failure | `500`, and `503` during an update pause or an unfinished setup |

-   The `DAV` header names no class 2, which is locking. The Finder
    therefore mounts the drive read-only.
-   `/dav/` does not list `/dav/files/`, so contacts and calendar apps
    never see it.

### Ended access answers 401

A removed device or a blocked account gets empty contacts and an empty
calendar (ADR 046), so that apps delete them. Files answer `401`. A tool
that syncs folders would take an empty drive for deleted files and
delete the member's copies.

### Junk filter in Apache

`public/dav/.htaccess` answers a fixed list of names below `/dav/files/`
with `404` before PHP starts: `._*`, `.DS_Store`, `desktop.ini`,
`Thumbs.db`, and other files that file managers look for on their own.
It applies at any depth, to every method, and regardless of letter case.
The paths of contacts and calendar are not filtered.

The list exists only there. PHP does not repeat it to hide such files
from listings.

### Transfer slots

Downloads may take only a part of the PHP processes:

-   A `GET` whose body is larger than 1 MiB needs a slot. `/dav/files/`
    and `/content/files/` share the slots.
-   A slot is a lock on a file in `cache/transfers/`, taken without
    waiting. The operating system releases it even if PHP dies.
-   The number follows from the worker limit in the System settings: 2
    while none is set, otherwise half of it rounded down, but at least 1
    and at most 8.
-   Without a free slot, WebDAV gets a plain `503` with `Retry-After`,
    and the browser a small German page that tries again by itself after
    a few seconds, because the app opens files as ordinary links.
-   If the host cannot lock files, there is no limit and a warning is
    logged.

### Clients

-   Finder, Windows Explorer, and DAVx5 are the intended clients.
-   macOS was tested with a real account and 5 PHP processes. Opening a
    folder with 200 files in Finder sent 246 requests, of which 24
    reached PHP. When no transfer slot is free, copying a large file
    fails at once with an error and is not repeated; folders still open.
-   Windows Explorer is **untested**. By default it refuses to download
    files above about 50 MB, which only a setting in the Windows registry
    changes.

### Out of scope

-   Writing, locking, and the `sync-collection` report.
-   Photos and other content.

## Rationale

Reading alone needs no locks and no answers to conflicts, and it keeps
the promise of ADR 046 that a stolen device password cannot change data.

The permission is separate because a drive makes copying everything
easy and costs the host more than the app does. An association can
decide for whom that is worth it.

The measurement decided where the filter belongs. In PHP, each of the
200 useless requests would still take a process.

Slots limit what remains: with 5 processes, 2 downloads leave 3 for the
app. Refusing at once is better than waiting, since a waiting request
takes a process too.

## Consequences

### Positive Consequences

-   Members open files in their file manager like any other file.
-   Access has one source: the grants of ADR 040.
-   No migration, no new API operation, and no new dependency.

### Negative Consequences / Trade-offs

-   Whoever gets the `files.webdav` permission opens the files with all
    device passwords they already have.
-   A file in the Dateiablage that carries a filtered name, such as
    `desktop.ini`, appears in the listing but cannot be opened over
    WebDAV. It stays available in the app.
-   The filter may save nothing on a host that sets a global
    `ErrorDocument` for `404` outside the files of the web root: Apache
    may then redirect internally, and PHP renders the `404` after all.
    Clients still get `404`. KCMS sets no `ErrorDocument` in `.htaccess`,
    because a host that forbids the directive would answer every sync
    request with `500`.
-   A download can be refused while others run. On a drive, the member
    has to start it again.
-   Files that a device has copied stay there when the access ends.

### Neutral Consequences

-   Requests are measured under the key `dav:files`, without a budget
    (ADR 045).

## Implementation Notes

-   **Protocol:** `DavTreeServer` in the core module `Dav` answers for a
    `DavTree`, next to the `DavServer` of ADR 046. It knows nothing about
    the Dateiablage. `FilesTree` in `Features/Files/Presentation/Dav`
    implements the interface through `FilesFacade` only.
-   **Order of checks:** `FilesFacade::entryAt()` checks `files.webdav`
    and finds the entry. The server asks it first in every request that
    reads, because `list()` and `download()` do not check the permission.
-   **Paths** are split before each name is decoded, so an encoded slash
    never separates names. Empty names, `.`, and `..` answer `404`. A
    directory is found with and without the slash at its end, a file only
    without.
-   **Names** are compared like in the app (ADR 040): regardless of
    letter case and Unicode form, because macOS may send decomposed
    characters. The answer repeats the names of the requested path as
    they were sent.
-   **`ETag`:** listing and download use the same one, from ID, change
    time, and size.
-   **Queries:** a listing needs one query per level of the path and a
    number that does not depend on how many files the folder has. The
    names of the people who changed the entries come with the listing
    that the app shares; they cost about one query per person, not per
    file.
-   **Text:** characters that XML 1.0 cannot hold are left out of
    `displayname`, since one of them would make a whole listing invalid.
-   An e2e test in `frontend/e2e/app.spec.ts` covers the filter through
    Apache.

## Security Considerations

-   Every request checks the permission and the grants on the server.
-   A hidden entry and a missing one give the same answer, so an answer
    never confirms a hidden name.
-   Files are always sent as downloads with `nosniff`, never inline.
-   The path, which holds file names, and the password are never logged.
-   A lost device can be removed alone in the app; its next request gets
    `401`.

## Open Questions

-   [ ] Does the filter keep PHP out on the shared host of the demo, or
    does the host set its own `ErrorDocument`?
-   [ ] Does DAVx5 work with real accounts, and what does Windows
    Explorer do?

## References

-   [PRD 009: Dateiablage](../../product/009_file_sharing.md)
-   [RFC 4918: WebDAV](https://www.rfc-editor.org/rfc/rfc4918)
-   [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
