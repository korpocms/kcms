# ADR 048: Photos

-   **Number:** 048
-   **Status:** Proposed
-   **Date:** 2026-12-24
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [036_groups_and_object_access.md](./036_groups_and_object_access.md);
    [038_events_and_calendar_feeds.md](./038_events_and_calendar_feeds.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md)

## Context

PRD 013 asks for photos that belong to events: an album per event,
uploads into the album, a Sichtbarkeit per photo, and four permissions.
ADR 019 planned a `Media` feature that would own the media of pages
and events. Pages do not exist yet, and photos of events have rules of
their own: they follow the event's visibility, they are deleted with
the event, and they need resizing that pages may never need.

Phones take photos of 12 to 48 megapixels in JPEG or HEIC. Decoding a
48-megapixel image in PHP needs about 190 MB of memory, more than the
`memory_limit` of most shared hosts (ADR 005).

## Decision Drivers

-   Features never depend on each other (ADR 001); `Events` stays
    unaware of photos.
-   An album is visible only to those who see its event (ADR 038).
-   Runs on shared hosting: no long-running process, modest memory.
-   Uploaded files are never executed and leak no metadata.
-   Reuse the patterns of the Dateiablage: sharded storage, uploads,
    content delivery, selection.

## Considered Options

### Option 1: A `Media` feature for pages and events

**Advantages:**

-   One place for every image of the instance.

**Disadvantages:**

-   Pages do not exist; the shared model would be guessed.
-   Event rules would reach into a generic feature through ports anyway.

### Option 2: Photos inside `Events`

**Advantages:**

-   Visibility and deletion are local.

**Disadvantages:**

-   `Events` grows by storage, image processing, and a second page.

### Option 3: A feature `Photos` that knows events through a port

**Advantages:**

-   One business capability per feature; `Events` gets only a list of
    the events a principal sees and a deletion hook.
-   A later `Media` for pages stays free to differ.

**Disadvantages:**

-   Every album asks `Events` through `app` which events the principal
    sees.

## Decision

Adopt option 3: the feature `Photos`, "Fotos" in the app. The planned
`Media` feature of ADR 019 no longer covers events.

### Events through ports

-   `Photos` declares the extension port `EventDirectory`. It returns the
    events the principal may see, with ID, title, start, whether they
    are all-day, and whether they are public. `app` implements it with
    `EventsFacade::eventSummaries()`, which applies the one visibility
    rule of events (ADR 038) and checks `events.view` like the event
    pages.
-   An album or photo whose event the principal may not see, or that no
    longer exists, answers like a missing one (ADR 039).
-   `Events` declares the extension port `EventDeletionListener` and
    calls it after an event is deleted. `app` implements it by deleting
    the event's photos under `events.manage`, lending
    `photos.all.manage` (ADR 027). A failing listener is logged; the
    event stays deleted, and photos of events that no longer exist are
    shown nowhere.
-   `Photos` declares `PersonNames` for the uploader's name in the large
    view, implemented by `app` like that of the Dateiablage (ADR 040).

### Permissions

Following the scope rule of ADR 036:

-   `photos.view`: the page "Fotos", every album, every photo.
-   `photos.own.manage`: upload, and delete one's own photos; implies
    `photos.view`.
-   `photos.all.manage`: upload, and delete every photo; implies
    `photos.own.manage`.
-   `photos.visibility.manage`: set any photo to internal or public;
    implies only `photos.view`.

A photo is one's own when `uploaded_by` is the caller's account.

### Data model

| Column | Content |
| --- | --- |
| `id` | `CHAR(36)`, also the name of its files on disk |
| `event_ref` | `CHAR(36)`, the event; no foreign key, features share no tables |
| `is_public` | `TINYINT(1)`, 0 for Intern by default |
| `taken_at` | `DATETIME NULL`, UTC, when the browser could read it |
| `width`, `height` | `SMALLINT UNSIGNED`, of the stored original |
| `size` | `INT UNSIGNED`, bytes of all its files |
| `original_name` | `VARCHAR(255)`, the uploaded name, for display and download |
| `uploaded_by` | `CHAR(36)`, the account; no foreign key |
| `uploaded_at` | `DATETIME`, UTC |

The table `photos_photo` has the indexes `(event_ref, taken_at)` and
`(uploaded_by)`.

### Upload and processing

-   The browser decodes each photo, turns it upright, scales it to at
    most 3000 pixels on the longer side, encodes it as JPEG, and sends
    it with the time it was taken, one request per photo
    (`v1/photos.upload`, an upload of ADR 032). Large phone photos thus
    never reach PHP, and `upload_max_filesize` is rarely an issue.
-   The server accepts JPEG, PNG, and WebP, detected with `finfo`, up to
    4000 pixels on the longer side. It decodes the image with GD and
    writes three JPEG files: the original at most 3000 pixels, `large`
    at 1600, and `thumb` at 480. Re-encoding drops all metadata,
    including the place, and anything else a file might carry.
-   GD with JPEG support becomes a required extension (ADR 005). Where
    it is missing, an upload answers `ImageProcessingUnavailable` and
    the app says so; reading stays possible.

### Storage and delivery

-   Files lie in `storage/core/photos/<ab>/<cd>/<id>`, `<id>-large`, and
    `<id>-thumb` below the data directory, sharded like the Dateiablage
    (ADR 040). Rows and files are written so that a failure leaves no
    row without its files; files without a row are harmless.
-   `/content/photos/album/<eventId>/<name>.zip?photos=<id>,<id>`
    sends the originals of up to 150 photos of an album as one ZIP
    archive, stored without compression, as JPEGs gain nothing. The IDs
    travel in the address, which Apache cuts off at about 8 KB; 150
    IDs stay well below. The archive is written to a temporary file that
    is removed when the request ends.
-   `/content/photos/<id>/<size>/<name>` delivers them (ADR 041), with
    the size `thumb`, `large`, or `original`, inline as `image/jpeg`;
    `?download` sends the original as an attachment. It needs
    `photos.view` and the event's visibility: anonymous callers get
    `401`, everyone else without access `404`. Responses are
    `Cache-Control: private` with an `ETag` from the ID; the bytes
    behind an ID never change.

### Public photos later

`is_public` is stored and changed now. Showing public photos on event
pages and to anonymous visitors is a later decision; it will need a
port in `Events` and a short public cache, because a photo can become
internal again.

## Rationale

Photos follow events closely, but only through two narrow ports, so
`Events` stays as it is and `Photos` owns storage and processing.
Resizing in the browser keeps PHP within shared-hosting limits; decoding
and re-encoding on the server still guarantees that nothing but pixels
is stored.

## Consequences

### Positive Consequences

-   One way to upload, reusing the Dateiablage's patterns.
-   No metadata leaves the instance with a photo.

### Negative Consequences / Trade-offs

-   The original resolution above 3000 pixels is lost.
-   Every album reads the visible events through `app`; fine for
    hundreds of events, a query by IDs later.
-   Browsers that cannot decode HEIC, such as Chrome, refuse HEIC files
    with a message.

### Neutral Consequences

-   ADR 019's `Media` feature, if it comes, covers pages only.

## Implementation Notes

-   Upload is a JSON-free multipart request with the parts `meta` and
    `file` (ADR 032).
-   The core module `Images` decodes, scales, and re-encodes with GD
    (ADR 026); the sizes, the quality, and the files stay in `Photos`.
-   Storage path: `<storage>/core/photos`, passed in by `App/Composition`.
-   `v1/photos.albums.list` takes a range of first days, `from` and
    `to`, each nullable. The app asks for one semester at a time while
    the page scrolls, and for everything while a search by words looks
    through every title. The Photos feature does not know semesters;
    the app passes their start days in. For a caller who may upload,
    the list also holds the events in the range without photos.

## Security Considerations

-   The disk name is the ID; client names never reach a path (ADR 040).
-   Re-encoding with GD removes polyglot content and metadata.
-   Delivery is `image/jpeg` with `nosniff` and a sandbox policy
    (ADR 041).
-   Every operation checks its permission and the event's visibility on
    the server.

## Open Questions

-   [ ] How public photos appear on event pages and the website.

## References

-   [PRD 013: Fotos](../../product/013_photos.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Move the image          Project stakeholders
                          processing into the
                          Images core module
  2026-12-27              Load the album list     Project stakeholders
                          by semester; list
                          events without photos
                          for uploaders
  2026-12-24              Download selected       Project stakeholders
                          photos as one ZIP
                          archive
  2026-12-24              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
