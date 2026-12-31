# ADR 019: Persistent Installation Storage

-   **Number:** 019
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [020_backup_and_restore_strategy.md](./020_backup_and_restore_strategy.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [025_installation_process.md](./025_installation_process.md);
    [028_server_side_rendering.md](./028_server_side_rendering.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md)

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

### Data directory

All installation data lives in one data directory:

```text
<data>/
├── config/            installation configuration and secrets
├── storage/
│   ├── core/          core-owned files
│   └── plugins/<id>/  plugin-owned files
├── cache/
│   └── <generation>/  disposable caches of one code generation
└── tmp/               update staging and uploads in progress
```

-   **Placement:** the data directory is `kcms/data/` inside the
    document root, below a directory that denies all HTTP access and
    is checked by a browser probe (ADR 025).
-   **Location:** the installer writes the locations of code and data
    into a paths file next to the front controllers. The file contains
    no secrets.
-   **Backups** (ADR 020) include `config/` and `storage/`, never
    `cache/` and `tmp/`.

### Configuration

Configuration files are PHP files that return an array, written by the
application with `var_export`. If a deny rule ever fails, requesting
such a file executes it and outputs nothing, whereas a JSON or INI file
would expose its secrets.

### Cache generations

-   Every change of code gets a new generation ID: an update, a rollback,
    and installing, updating, or removing a plugin.
-   Caches such as compiled templates (ADR 028) live in
    `cache/<generation>/`. After a change they are warmed in-process and
    older generations are deleted. A rollback switches back to the
    previous generation.
-   Modules receive cache paths from core `Configuration`; they never
    build paths themselves.

### File delivery

-   Features that keep files own their byte stores in their own
    `DataAccess` layer, below `storage/core/<feature>/`; there is no
    core `Storage` module. Other features and plugins reference files by
    ID through the owning facade. URLs are built when rendering and never
    stored in content.
-   **Layout of a byte store:** `storage/core/<feature>/`, where
    `<feature>` is the feature's module name in lower case, such as
    `storage/core/files/`. `App/Composition` passes this directory to
    the feature as `storageDirectory`. A feature that keeps several
    kinds of files gives each a store below it, such as
    `storage/core/members/photos/`.
-   **File names:** `<ab>/<cd>/<id>`, where `<id>` is the server-generated
    UUID of the item and `<ab>` and `<cd>` are its first two hex pairs,
    so no directory grows large. Names carry no extension and nothing
    from the client.
-   **Exception, the favicon:** an installation has at most one, so it is
    no item with an ID but the single fixed file
    `storage/core/association/favicon.png`; one is set if the file
    exists. The name comes from the application, never from the client,
    and the file is always a PNG, checked by its content.
-   **Variants:** a variant of an item adds a suffix to its name:
    `<id>-<variant>`. The stored original has no suffix. Variant names
    are lower case and the same in every feature: `large` for the large
    view, `thumb` for grids, and `square` for a square cut, such as a
    member's photo in lists.
-   **Writing:** a file is written next to its target as `<name>.part`
    and renamed over it, so a reader sees the whole old or the whole new
    file.
-   A planned `Media` feature owns the media of pages, with their
    visibility. The photos of events belong to the `Photos` feature
    (ADR 048), and the `Files` feature is the internal Dateiablage
    (ADR 040).
-   Files are delivered by PHP through `GET /content/<owner>/<rest>`
    (ADR 041), outside the API, because elements such as `<img>` and
    links in mails can only send `GET` requests without a body
    (ADR 032). A name segment is only for readable URLs and download
    names; the ID decides. Variants such as thumbnails add a segment
    before the name.
-   The owning facade checks the permission (ADR 027). A picture of an
    internal event is delivered only to members.
-   In `Media`, the content behind a file ID never changes; replacing a
    file creates a new ID. Public media are sent with
    `Cache-Control: public, max-age=31536000, immutable` and an `ETag`;
    restricted files with `Cache-Control: private` and an `ETag`. The
    Dateiablage replaces files in place and derives the `ETag` from the
    ID and the time of the change (ADR 040).
-   Image variants are generated on first request and kept in
    `storage/`, not in the cache, because generating them is expensive.
-   A disposable public copy of public images in the web root is a
    possible later optimization, not part of the first release.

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

A later plugin storage API gives each plugin access only to its own
logical namespace. Store file metadata, ownership, MIME type, size,
checksum, and references in the database where appropriate. Do not let
plugins choose arbitrary filesystem paths. Keep private files in the
denied data directory; serve public files through controlled URLs or a
deliberate public storage area. Store page trees and page revisions in
the database; store uploaded media referenced by those pages in
persistent storage.

### Paths file and configuration files

Proposed overnight, pending review:

-   **Paths file:** `kcms-paths.php` returns an array with `code` (the
    release directory, which contains `backend/`), `data` (the data
    directory), and `release` (the release ID). The release ID
    `development` marks a checkout that runs directly, such as the
    Docker environment. Only such a release falls back to the `DB_*`
    environment variables while `config/database.php` does not exist,
    and the updater never replaces it. Without a paths file, the front
    controllers answer `503`.
-   **Files:** `config/database.php` holds the database connection,
    `config/instance.php` the instance's origins, colour theme
    (ADR 034), debug mode, log retention, and performance retention
    (ADR 045), `config/cache.php` the cache generation,
    `config/installation.php` the progress and claim of the setup
    (ADR 025), `config/updates.php` the update mode (ADR 018), and
    `config/network.php`, written only in development,
    the private hosts that outgoing requests may reach (ADR 024). While no
    generation is recorded, the release ID is the generation. The update
    pause of ADR 018 is the file `tmp/update-pause.php`.
-   **Origins:** the `origins` of `config/instance.php` are the
    addresses under which members reach the instance, such as
    `https://verbindung.example`; the first is the main address, which
    links in mails use (ADR 030). Administrators edit them in
    Konfiguration › Allgemein ("Hauptadresse" and "Weitere Adressen"),
    which writes the list through `InstallationConfiguration` and keeps
    the file's other entries. No installation step writes them yet;
    while the list is empty, the instance accepts the origin each
    request is sent to, and link mails cannot be sent.
-   **Reading:** the application never includes a configuration file.
    Core `Configuration` parses the returned array literal instead, as
    ARCH-10 allows includes only for plugin discovery, so a tampered
    file cannot run code. Writes go to a temporary file in the same
    directory that is renamed over the old one.

## Security Considerations

Normalize and validate paths, prevent traversal, generate server-side
filenames where appropriate, enforce upload limits, inspect file types,
and ensure uploaded files cannot execute as PHP. Apply access control to
private downloads.

Uploaded files are stored under server-generated names without their
original extension, and `storage/` denies all HTTP access in addition to
the denied `kcms/` directory around it (ADR 025). The compiled template
cache contains executable PHP and must never be reachable from the
web.

## Open Questions

-   [x] Should public assets use a separate public storage namespace or
    controlled download endpoints? A controlled endpoint below
    `/content/` (ADR 041), for all files.
-   [x] How should storage paths be mapped on hosts with a fixed
    document root? All hosts use one layout inside the document root
    (ADR 025); the data directory is `kcms/data/`.
-   [x] How do plugins register their files with the `Media` feature so
    that they are delivered through `/content/`? Not in the first release,
    which has no business-data contracts (ADR 011). A files contract,
    including how a plugin sets a file's visibility, is designed with
    the first plugin that needs uploads. Until then, plugins keep
    private files in their storage namespace. Static files shipped in a
    plugin package are not uploads; ADR 012 defines their delivery.

## References

-   017_application_update_and_rollback_strategy.md
-   020_backup_and_restore_strategy.md
-   008_plugin_database_ownership.md
-   022_page_content_and_revision_lifecycle.md
-   025_installation_process.md
-   028_server_side_rendering.md
-   032_rpc_api_conventions.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Keep the update mode    Project stakeholders
                          in `config/updates.php`
  2026-12-29              Keep the colour theme   Project stakeholders
                          in `config/instance.php`
  2026-12-29              Except the favicon, a   Project stakeholders
                          single fixed file, from
                          the file names
  2026-12-25              Name byte stores,       Project stakeholders
                          files, variants, and
                          partial files the same
                          in every feature; list
                          `config/network.php`
  2026-12-24              Give the photos of      Project stakeholders
                          events to Photos
                          (ADR 048)
  2026-12-23              Keep the performance    Project stakeholders
                          retention in
                          `config/instance.php`
  2026-12-22              Rename the planned      Project stakeholders
                          media feature to
                          `Media`; let features
                          own their byte stores
                          instead of a core
                          `Storage` module;
                          deliver files through
                          /content/ (ADR 041)
  2026-12-22              Edit the origins in     Project stakeholders
                          Konfiguration ›
                          Allgemein
  2026-12-21              Add the setup state     Project stakeholders
                          file (proposed
                          overnight, pending
                          review)
  2026-12-21              Define the paths file   Project stakeholders
                          and the configuration
                          files (proposed
                          overnight)
  2026-12-20              Place data inside the   Project stakeholders
                          document root

  2026-12-20              Defer plugin files in   Project stakeholders
                          /media/
  2026-12-20              Deliver files through   Project stakeholders
                          /media/
  2026-12-20              Define the data         Project stakeholders
                          directory and cache
                          generations
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
