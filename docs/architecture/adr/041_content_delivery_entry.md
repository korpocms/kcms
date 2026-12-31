# ADR 041: Content Delivery Entry

-   **Number:** 041
-   **Status:** Proposed
-   **Date:** 2026-12-22
-   **Decision makers:** Project stakeholders
-   **Supersedes:** the `/media/` route of
    [ADR 019](./019_persistent_installation_storage.md) (File delivery)
    and the reserved `media` segment of
    [ADR 021](./021_public_page_rendering_and_seo.md)
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [025_installation_process.md](./025_installation_process.md);
    [026_source_layout.md](./026_source_layout.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [038_events_and_calendar_feeds.md](./038_events_and_calendar_feeds.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [045_performance_measurement.md](./045_performance_measurement.md)

## Context

The API never delivers files (ADR 032): links, `<img>`, and downloads
can only send a `GET` without a body. ADR 019 therefore reserved
`/media/<id>/<name>` for one planned feature, and ADR 021 lists every
reserved top-level segment. The Dateiablage (ADR 040) now needs file
delivery as well, with other rules than public media, and an export of
the activity log is planned. Each new kind of content would add a
top-level segment, a front controller, a rewrite rule, and a reserved
page path, and would shrink the paths left for pages.

## Decision Drivers

-   Features never add top-level routes; page paths stay predictable.
-   One front controller and one rewrite rule for all delivered
    content, on shared hosting (ADR 005).
-   The owning feature decides access, as in the API.
-   Safe delivery of files that members uploaded.
-   Large files, resumed downloads, and browser caching.

## Considered Options

### Option 1: A top-level segment per feature

`/media/`, `/files/`, `/exports/`, each with its own front controller.

**Advantages:**

-   Short URLs.

**Disadvantages:**

-   Every feature reserves a page path and changes the root
    `.htaccess`, the installer, and the updater.

### Option 2: Deliver through the API

A `GET` operation under `/api/` returns the bytes.

**Advantages:**

-   No new entry.

**Disadvantages:**

-   Breaks ADR 032: every API operation is a `POST` with JSON.

### Option 3: One content entry with owner prefixes

`/content/<owner>/<rest>`: the first segment names the feature that
answers; the rest is the feature's own.

**Advantages:**

-   One reserved segment, one front controller, one rewrite rule.
-   Features add content without touching routing or deployment.

**Disadvantages:**

-   URLs are one segment longer.

## Decision

Adopt option 3.

### The entry

-   `GET` and `HEAD` under `/content/` go to the front controller
    `public/content/index.php`. Other methods answer `405`. Nothing
    under `/content/` changes state.
-   The root `.htaccess` lets `content/` through like `api/` and
    `app/`; `content` cannot be the first segment of a page path.
-   `/content/<owner>/<rest>`: `<owner>` is a prefix registered by
    exactly one feature; `<rest>` is passed to that feature unchanged.
    An unknown prefix answers `404`.
-   `/feeds/` (ADR 038) stays as it is: calendar clients subscribe to
    its addresses, which must not change.
-   The installer and the updater copy the new front controller and
    its `.htaccess` like the others (ADR 025, ADR 017).

### Registration

-   Core `Http` defines the interface `ContentEntry` with `prefix()` and
    `respond(rest, request)`. It lives in core so that features can
    implement it without depending on `app`.
-   A feature implements it in `Presentation/Content/` and reaches its
    domain only through its facade.
-   `ContentRouter` in `App/Presentation` maps prefixes to entries.
    `App/Composition` registers the entries; a prefix registered twice
    is a bug and fails the boot.
-   Plugins do not register prefixes until the plugin contract defines
    it (ADR 011).

### Authentication and access

-   Requests are authenticated like `/api/`: the session cookie of ADR
    030 builds the principal. `GET` and `HEAD` need no `Origin` check.
-   The entry honors the update pause (ADR 018) with `503` and answers
    `503` until the installation is finished.
-   **Exception:** the prefix `appearance` is answered before the update
    pause, the installation check, and authentication. Its only path,
    `/content/appearance/theme.css`, holds the colours of the
    installation (ADR 034), which every page links and waits for,
    including the setup, the login, and the update notice. It is public,
    reads only `config/instance.php` and a file of the release, and uses
    neither the session nor the database. Before a theme is chosen, or
    when the configuration cannot be read, it is violet. No other prefix
    gets this exception without a change of this ADR.
-   The owning feature's facade checks permissions, as for its API
    operations (ADR 027). The router checks nothing itself.
-   Content the caller may not see answers like missing content
    (ADR 039): `404`. An anonymous caller asking for content that needs
    a login gets `401`, so the app can offer the login; the `401` does
    not reveal whether the content exists.

### Headers

-   Every response carries `X-Content-Type-Options: nosniff`.
-   An owner decides between inline display and download. Inline
    responses add `Content-Security-Policy: sandbox`, so an uploaded
    document cannot run scripts in the instance's origin. Files
    (ADR 040) are inline only for PDF, PNG, JPEG, GIF, and WebP;
    everything else, and every request with `?download`, is sent as
    `Content-Disposition: attachment`.
-   `Cache-Control: private` by default. An owner may send `no-store`,
    for example for exports with personal data. Public content with
    long caching is decided by the feature that delivers it, such as
    `Media`. The colours of the installation are sent with `no-cache`
    and an `ETag`, so a changed theme shows on the next page and an
    unchanged one costs a `304`.
-   The download name comes from the URL's last segment, encoded per
    RFC 6266; the ID in the URL decides what is delivered.

### Files

Core `Http` offers a streaming file response for owners that deliver
files:

-   `ETag`, with `304` for a matching `If-None-Match`.
-   `Range` with `206` for a single range, `416` for an invalid one, so
    interrupted downloads continue.
-   `HEAD` answers with the headers and no body.
-   The bytes are streamed, never read into memory as a whole.

Files of the Dateiablage are delivered at
`/content/files/<id>/<name>`, with `?download` to force a download.

### Large downloads

A download occupies a PHP worker until its last byte is sent, and shared
hosts allow few workers. Without a limit, a handful of slow downloads
would leave none for everyone else. The installation therefore sends
only a few large files of the Dateiablage at once:

-   A `GET` whose response sends more than 1 MiB of a file needs a
    transfer slot. `HEAD`, `304`, smaller files, and smaller ranges need
    none.
-   The worker limit of ADR 045 sets the number of slots: half the
    workers, at least 1 and at most 8, or 2 while no worker limit is
    set.
-   A request never waits for a slot, because waiting would occupy the
    worker the limit keeps free. Without a free slot, it answers `503`
    with `Retry-After`, `Cache-Control: no-store`, and a small page that
    asks for the file again after 5 seconds. The app opens files as
    ordinary links, so the page does this itself, without a script.
-   If the host cannot lock files, there is no limit, and a warning is
    logged: a missing limit must not stop downloads.
-   Only the prefix `files` is limited. Photos, page images, and exports
    are not.

## Rationale

One prefix-based entry keeps the route list of ADR 021 closed: new
kinds of content cost a registration, not a reserved path, a rewrite
rule, and a change to installer and updater. Authentication like the
API and permission checks in the facade keep one security model for
both entries. The headers follow from delivering untrusted uploads
from the instance's own origin: `nosniff` and a sandbox stop an
uploaded HTML or SVG file from running as part of the app.

## Consequences

### Positive Consequences

-   Features deliver content without touching routing or deployment.
-   One place sets the security headers for all delivered content.
-   Resumable, cacheable downloads for every owner.

### Negative Consequences / Trade-offs

-   URLs carry the extra `/content/` segment.
-   A feature that needs a public, long-cached URL still goes through
    PHP for every request.
-   Someone who opens a large file while every transfer slot is taken
    waits for it on a page that retries.

### Neutral Consequences

-   The planned `Media` feature delivers under a prefix of
    `/content/` instead of `/media/`.
-   The planned export of the activity log can use its own prefix.

## Implementation Notes

-   `Entry::handleContent()` and `Kernel::respondToContent()` follow
    the feed entry; the request passes the update pause, the installed
    check, and the session authentication before `ContentRouter`.
-   `AppearanceContentEntry` of the Association feature is routed before
    these checks. It is also registered with the other entries, so the
    request log knows its prefix and no other entry can take it. When
    the configuration is invalid and the kernel cannot open,
    `FailedBoot` still serves it and answers everything else with `500`.
-   `Kernel::respondToContent()` builds `ContentRouter` from
    `Kernel::contentEntries()` after the installed check. A prefix
    registered twice, or one that is not lower-case letters, digits,
    and inner hyphens, throws `Unrecoverable`, so the request ends in
    the crash handler with `500` before anything is delivered.
-   `<rest>` reaches the entry as the client sent it, still
    percent-encoded: an encoded `/` in a file name stays apart from the
    separators, and the entry decodes each segment itself. A path
    without a rest, or with a `.` or `..` segment, encoded or not,
    answers `404` before any entry is asked.
-   Every response below `/content/` gets `X-Content-Type-Options:
    nosniff`, and `Cache-Control: private` unless the owner set its own.
-   ADR 026 names the presentation layer of delivered content
    `Presentation/Content` (`feature:presentation.content-entry`).
-   The enforcement matrix checks that the web root keeps only the
    agreed entries (ARCH-39), and that `ContentEntry` implementations
    lie only in `Presentation/Content/` (ARCH-39,
    `ContentEntriesStayInPresentationContent`).
-   The first entry is `FilesContentEntry` with the prefix `files`
    (ADR 040). A query parameter `download` forces an attachment; the
    request exposes the query through `Request::hasQueryParameter()`.
-   `AssociationContentEntry` delivers the favicon of the installation
    at `/content/association/favicon`, for anonymous callers too, or
    `404` while none is set. The address is fixed, so the response sends
    `Cache-Control: no-cache` and browsers revalidate it by its `ETag`.
    Administrators replace or remove it in Konfiguration › Allgemein, whose preview
    adds the content hash as `?v=` to show a new favicon at once.
-   `WebsiteContentEntry` delivers the style sheet of the public pages at
    `/content/website/public.css`, revalidated by its `ETag` in the same
    way.
-   The same entry delivers page images at `/content/website/media/<id>`,
    and in one of the sizes at `/small`, `/medium`, or `/large` below it;
    without a size, `/<id>` answers with the large one. They are
    public to anyone who knows the address, also before a page shows
    them, which the image picker says. An image never changes under its
    ID, so it is sent with `Cache-Control: public, max-age=31536000,
    immutable`.

-   `TransferSlots` of core `Http` keeps one lock file per slot in
    `cache/transfers/` and takes a non-blocking `flock` on it. The
    operating system frees the lock when PHP ends, also after a crash or
    when the client disconnects, so no slot has to be cleaned up.
-   `TransferLimit` in `App/Presentation` decides whether a response
    needs a slot. The kernel applies it to the prefix `files`, and to
    files over WebDAV (ADR 052), after the entry has answered, so a caller without access still gets `401` or
    `404`, and frees the slot right after the response is sent, before
    the work after the response. `DownloadsBusyPage` is the page.

## Security Considerations

-   Every request is authorized by the owning facade; an entry that
    forgets the check exposes content, so entries call facade methods
    that check on their own.
-   Hidden content answers `404` (ADR 039); `401` is only sent where
    any anonymous request would get it.
-   The style sheet of the theme reveals only the chosen colour. The
    stored value selects one of the known themes and never becomes a
    filesystem path.
-   No state changes on `GET`, so the missing `Origin` check is safe
    (ADR 030).
-   `nosniff` and the sandbox CSP stop uploaded HTML, SVG, and scripts
    from running in the instance's origin.
-   `<rest>` never becomes a filesystem path; owners resolve IDs.

## Open Questions

-   [ ] Should public media use a disposable public copy in the web root
    instead of PHP delivery (ADR 019)?

## References

-   [RFC 9110: HTTP Semantics, Range Requests](https://www.rfc-editor.org/rfc/rfc9110#section-14)
-   [RFC 6266: Content-Disposition](https://www.rfc-editor.org/rfc/rfc6266)
-   [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Limit how many large    Project stakeholders
                          files of the
                          Dateiablage are sent at
                          once
  2026-12-29              Serve the colours of    Project stakeholders
                          the installation in
                          every state, before the
                          update pause and the
                          login (ADR 034)
  2026-12-29              Record the images of    Project stakeholders
                          the public pages
  2026-12-29              Call the pages feature  Project stakeholders
                          Website (ADR 023)
  2026-12-29              Record the style sheet  Project stakeholders
                          of the public pages
  2026-12-29              Record the favicon      Project stakeholders
                          entry of Association
  2026-12-22              Add the rule for        Project stakeholders
                          content entries with
                          the Files entry
  2026-12-22              Record the router,      Project stakeholders
                          encoded rest, and web
                          root rule as built
  2026-12-22              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
