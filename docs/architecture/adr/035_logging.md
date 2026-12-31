# ADR 035: Logging

-   **Number:** 035
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [031_mail.md](./031_mail.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [033_scheduled_work.md](./033_scheduled_work.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md)

## Context

Many ADRs require something to be logged, but none defines logging as a
whole:

-   ADR 026 defines a core `Logging` module in PHP and a `logging` core
    module in the frontend. `Logging` depends only on `Clock` and
    `Configuration`; `Database` depends on `Logging`.
-   Plugins get a logger tagged with their plugin ID (ADR 011).
-   Renderer and block failures (ADRs 021, 023, and 028), denied
    permission checks (ADR 027), rejected loopback attempts (ADR 024),
    plugin lifecycle operations (ADR 013), migrations (ADR 018), and job
    failures (ADR 033) are logged.
-   Request logs record the operation and status, and the body only when
    it holds no personal data (ADR 032). Secrets and tokens are never
    logged (ADRs 017, 030, and 031).
-   PRD 003 describes a general activity log that explains in plain
    words what happened, with detailed logs for administrators who need
    technical information.
-   A plugin bundle that fails to load marks the plugin as failed
    (ADR 012), which the server has to learn about.

Logs hold personal data such as user IDs and must not be kept longer
than needed. Shared hosting offers PHP and the database only (ADR 005).

## Decision Drivers

-   One place to find out what happened, for technical and
    non-technical administrators.
-   Entries survive the failures they describe, including rolled-back
    transactions and restored update snapshots.
-   Little personal data, kept for a limited time.
-   No module cycles and no global state (ADR 026).
-   Few runtime dependencies (ADR 003).

## Considered Options

### Storage

#### Option 1: Log table in the database

**Advantages:**

-   Indexed filters by time, level, event, and actor.
-   Retention through the expiring rows of ADR 033.

**Disadvantages:**

-   Needs a fallback when no database is configured or reachable.
-   Writes must not be undone by transactions or update restores.

#### Option 2: Daily JSON-line files in the data directory

**Advantages:**

-   Works without the database.

**Disadvantages:**

-   Filtering means reading files; rotation and deletion are own code.

### Activity log

#### Option 1: A formatted view of the log

Entries that matter to administrators carry an event code; the activity
log shows only those, formatted as sentences.

**Advantages:**

-   One write path, one store, one retention.
-   Technical details of an activity are the entries around it.

**Disadvantages:**

-   Every activity event needs a formatter text.

#### Option 2: A separate activity log

**Advantages:**

-   Independent of technical logging.

**Disadvantages:**

-   Two write paths and stores for the same events.

### Implementation

#### Option 1: Own PSR-3 implementation

**Advantages:**

-   Covers exactly the buffering, sink, fallback, and event model needed.
-   Only the interface package `psr/log` as dependency.

**Disadvantages:**

-   Own code to maintain.

#### Option 2: Monolog

**Advantages:**

-   Many ready-made handlers and formatters.

**Disadvantages:**

-   An additional package in every release, while the table sink, the
    event model, and the fallback remain own code.

## Decision

Use one log in a database table, written through an own PSR-3
implementation in core `Logging`. The activity log is a formatted view
of that table.

### One log, two views

-   **Technical view:** all entries, for troubleshooting.
-   **Activity view:** only entries that carry an event code, formatted
    as one plain sentence each from the message catalogue, such as
    "Update 1.3.0 installed" or "Anna disabled the plugin Gallery".
    The log stores codes and parameters, never translated text
    (ADR 026).
-   An activity entry links to the technical entries of the same request
    or job through their correlation ID. The link appears only for
    users who may read the technical view.
-   Records owned by a feature, such as the page history (ADR 022) or
    the mail send log (ADR 031), are business data of that feature, not
    log entries. They may follow the same retention.

### Entry structure

| Field | Content |
|---|---|
| `time`, `level` | Time and PSR-3 level |
| `channel` | Writer: a core module, a feature, `frontend`, or `plugin:<id>` |
| `message` | Fixed English text without values, such as "Block renderer failed" |
| `context` | JSON with the values, such as the page ID and block type |
| `event`, `params` | Activity entries only: an event code and its parameters |
| `actor` | User ID of the person who caused the entry, if any |
| `correlation` | ID of the request or job that wrote the entry |
| `expires_at` | Time plus the retention (ADR 033) |

### Content rules

-   Entries from `info` upward are stored. `debug` is stored only when
    debug mode is enabled in the installation configuration (ADR 019).
    Request logs (ADR 032) are `info`.
-   Personal data appears only as IDs. Names, e-mail addresses, IP
    addresses, and free text from users are never logged; the activity
    view resolves names when it displays an entry and shows a deleted
    user as such.
-   Passwords, tokens, session IDs, credentials, and request or response
    bodies that contain personal data are never logged.
-   Messages are fixed; values go into `context`, so entries stay
    filterable and no personal data enters through string building.
-   Expected failures are logged as the failure value in `context`
    (`['failure' => $failure]`); the log turns it into structured data
    with its type, and its case or fields (ADR 037).
-   Unrecoverable errors, which only the crash handler of the kernel
    catches, are logged with class, message, and stack trace in
    `context`. Visitors never see them (ADR 001).

### Retention

Every entry expires after **90 days**. The expiry job of ADR 033 deletes
expired entries; the retention is configurable.

### Writing

-   **Sink port:** `Logging` defines a sink interface. `Database`
    implements it with the log table, and `App/Composition` passes the
    sink to `Logging`. `Logging` does not depend on `Database`.
-   **Buffer:** `Logging` buffers entries and writes them in one batch
    at the end of the request or job, outside any transaction, so a
    rollback does not remove them. A shutdown handler flushes the buffer
    after a fatal error.
-   **Update snapshots:** the log table is excluded from the snapshot of
    an update (ADR 018), so a restore keeps the entries that explain a
    failure.
-   **Fallback:** without a configured or reachable database, such as
    during installation (ADR 025), entries go to PHP's `error_log()`.

### Access to the views

-   **Two permissions:** one to read the activity view and one to read
    the technical view. Associations often give them to different
    people: the board wants to know what happened, the webmaster needs
    the technical details.
-   **Defaults:** the member role holds neither. The role of the first
    administrator created in setup (ADR 025) holds both.
-   **Ownership:** core modules define no permissions (ADR 027). A
    small `Activity` feature owns both permissions, the read API, and
    the screens; it reads entries through a read port of `Logging`.
-   **Screens:** one screen in the administration area of the
    application, with a switch to the technical view for users who
    hold that permission. The technical view is "Protokoll" in the
    navigation group "System" (PRD 005), at `/app/system/log`.
-   **Release:** the screens are not part of the first development
    release (ADR 001). Logging runs from the start, so entries exist
    once the screens arrive.

### Reading the log

-   **Read port:** `Logging` defines the read port `LogReader` next to
    the sink. `Database` implements it as `DatabaseLogReader` on the log
    table, and `App/Composition` passes it to the `Activity` feature, so
    `Logging` still does not depend on `Database`.
-   **Queries:** a `LogQuery` filters by minimum level, which includes
    every more severe level, by channel, by a time range, and by
    correlation ID. The reader also lists the channels of the stored
    entries, from which the channel filter is chosen.
-   **Correlation filter:** the `correlation` filter of
    `v1/activity.log.list` and of the export takes any text of 1 to 128
    characters and matches it exactly. A value that matches no entry
    returns no entries; it is not an error.
-   **Channels:** the API operation `v1/activity.log.channels` lists
    those channels for the channel filter; it needs `activity.log.read`.
-   **Values as text:** `v1/activity.log.list` sends the `context` and
    `params` of an entry as JSON text, indented by two spaces, because
    ADR 029 allows only objects with a fixed schema and their shape is
    free.
-   **Names:** each entry of a page carries its actor as user ID and
    display name. The `Activity` feature reads the names of a page in one
    call through its extension port `UserNames`, which `App/Workflows`
    implements with the `Access` facade. A deleted user has no name. If
    the names cannot be read, the page comes without them, says so with
    `namesUnavailable`, and the failure is logged; the view then shows
    those users by their ID instead of as deleted. Names never enter the
    entries themselves.
-   **Paging:** entries are listed newest first, by descending ID, 50 per
    page. The next page is read with `before` set to the ID of the last
    entry of the previous one (keyset paging), so entries written
    meanwhile neither shift nor repeat a page.
-   **Permissions:** `activity.log.read` grants the technical view and
    `activity.events.read` the activity view. Administrators hold both;
    groups may be granted them.
-   **Indexes:** the log table carries indexes on `level` and `channel`.
    An InnoDB secondary index carries the primary key, so each serves a
    filter on its column with the newest IDs first.

### Log page filter

-   **Toolbar:** the technical view filters by a correlation search, a
    time range, and a filter menu with the minimum level (warning by
    default) and the channel. The correlation search takes free text,
    trimmed and cut to 128 characters, and filters 300 ms after the last
    keystroke; an empty field does not filter.
-   **Quick ranges:** the last 5, 15, and 30 minutes, 1, 3, 6, 12, and
    24 hours, and 2, 7, and 30 days, each reaching back from now with an
    open end. A day counts as 24 hours, regardless of changes to or from
    daylight saving time. The last seven days are the default. The quick
    range "all", labelled as the last 90 days, has no lower bound and
    shows every stored entry, which retention limits to 90 days.
-   **Exact range:** a start and an end, each a date and a time entered
    in the browser's time zone and sent as UTC moments; either may stay
    open. The end is the first moment no longer included.
-   **Address:** the page address holds the filter, leaving defaults
    out. `range` names a quick range and wins over `from` and `to`, the
    RFC 3339 moments of an exact range. Older addresses with days
    (`YYYY-MM-DD`) still work: a day starts at local midnight, a `to`
    day includes that whole day, and an empty `from` without `to` means
    "all".
-   **Now:** a quick range is resolved to the current time when the page
    loads, whenever the filter changes, and with "Aktualisieren"; loading
    older pages keeps the times of the first page.

### Export

-   **Endpoint:** the technical view exports the entries that match its
    filter as a file through the content entry of ADR 041:
    `GET /content/activity/kcms-log-<any>.jsonl?minLevel=…`. The query
    takes `minLevel` (required), `channel`, `from` and `to` (RFC 3339
    times; `to` is the first time no longer included), and
    `correlation` (any text of 1 to 128 characters). The download name comes from the server:
    `kcms-log-<from>-<to>.jsonl` with days as `YYYYMMDD` in the
    instance's time zone; `from` is the start of the filter or else the
    day of the oldest entry in the file, `to` the last day the filter
    includes or else today.
-   **Format:** JSON Lines, one compact JSON object per entry and line,
    newest first, as `application/x-ndjson; charset=utf-8` with
    `Content-Disposition: attachment` and `Cache-Control: no-store`.
    The fields are `id`, `time`, `level`, `channel`, `message`,
    `context` (object), `event`, `params` (object or null), `actor`,
    `correlation`, and `expiresAt`; times are ISO 8601 in UTC.
-   **IDs only:** `actor` is the user ID or null. The export never
    resolves names, so a file that leaves the instance carries no more
    personal data than the log itself.
-   **Limits:** at most 10,000 entries and 20 MiB. When a limit leaves
    out older entries that match the filter, the response carries
    `Kcms-Export-Cut-Off` with the time of the oldest entry in the file,
    and the screen offers to narrow the range to export the rest.
-   **Status codes:** `200` with the file; `401` for an anonymous
    caller; `404` without `activity.log.read`, for an address that is no
    such file name, and for a query that is no valid filter (ADR 039:
    nothing below `/content/` explains); `503` when the log cannot be
    read.

### Interfaces

-   `Logging` implements PSR-3's `LoggerInterface`, so libraries such as
    Doctrine and PHPMailer log into it.
-   First-party code additionally records activity events through a
    typed method. Event codes are enums owned by the feature or core
    module that records them, like permissions (ADR 027).
-   Plugins receive a PSR-3 logger with channel `plugin:<id>` (ADR 011).
    `psr/log` is provided by the core and never bundled by plugins
    (ADR 010). Activity events for plugins need plugin-provided texts
    and come when a plugin needs them (ADR 009).

### Frontend

-   The frontend `logging` module defines a sink port as well;
    `app/composition` passes a sink that sends entries through
    `network`.
-   Warnings and errors, including failed plugin bundles (ADR 012) and
    errors caught by error boundaries, are sent in batches to an API
    operation and stored with channel `frontend` or `plugin:<id>`.
-   Only signed-in users can send entries. Anonymous screens such as
    login and application log to the console only.
-   The server accepts only the fields of the entry structure, limits
    entries per session and minute, and applies the same content rules;
    URLs are stored without query strings.

## Rationale

In ten years of running the previous version of the product, its
database was never unreachable, so a table is reliable enough and gives
indexed filtering and retention through expiring rows. The cases a table
does not cover, missing database, rollbacks, and restored snapshots, are
covered by the fallback, the buffer, and the snapshot exclusion.

Deriving the activity log from the log keeps one write path and lets
every activity show its technical details. Storing codes instead of
sentences keeps texts in the presentation, as ADR 026 requires.

Monolog would add a package to every release while the parts this
decision needs would still be own code. PSR-3 keeps libraries and
plugins compatible without it.

## Consequences

### Positive Consequences

-   Administrators find activities and technical details in one place.
-   Retention and filtering use existing mechanisms (ADR 033).
-   Log entries hold IDs rather than names, so deleted users do not
    linger in the log.
-   Frontend and plugin failures become visible to administrators.

### Negative Consequences / Trade-offs

-   Entries of a request are written only at its end; a process killed
    without running shutdown handlers loses them.
-   Every activity event needs a text in the message catalogue.
-   Errors on anonymous frontend screens reach only the browser console.

### Neutral Consequences

-   The log table is part of database backups (ADR 020).
-   The screens for both views are part of the application UI, whose
    structure is not yet defined (PRD 003).

## Implementation Notes

-   The correlation ID is created per request and per job run, and is
    returned to the frontend so its entries share it.
-   The log table carries indexes on `time`, `level`, `channel`,
    `event`, `actor`, `correlation`, and `expires_at`.
-   Libraries that log through PSR-3 get a channel of their own, such as
    `doctrine`.
-   The frontend sink keeps its batch small and drops entries when the
    limit is reached rather than retrying indefinitely.

## Security Considerations

-   Log entries can reveal how the system behaves; only users with the
    corresponding permission may read them (ADR 027).
-   The frontend log operation is authenticated, limited, and validated
    like every other operation; anonymous writes are rejected so the
    table cannot be flooded from outside.
-   Secrets and personal data beyond IDs are kept out of entries by the
    content rules; code review checks new log calls against them.

## Open Questions

-   [x] Which permissions grant access to the activity view and to the
    technical view, and where do the screens live? Two separate
    permissions owned by an `Activity` feature, whose screen lives in
    the administration area (see Access to the views).

## References

-   [PSR-3: Logger Interface](https://www.php-fig.org/psr/psr-3/)
-   [Monolog](https://github.com/Seldaek/monolog)
-   PRD 003 Software and Plugin Updates
-   011_plugin_backend_extension_api.md
-   012_plugin_frontend_extension_api.md
-   018_automated_update_and_plugin_migrations.md
-   026_source_layout.md
-   033_scheduled_work.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Place the log in the    Project stakeholders
                          navigation group
                          "System"

  2026-12-22              Accept any correlation  Project stakeholders
                          text of 1 to 128
                          characters; filter the
                          log page by quick and
                          exact time ranges

  2026-12-22              Send context and        Project stakeholders
                          params as JSON text;
                          show actors with their
                          display names; flag a
                          page whose names could
                          not be read; export the
                          log as JSON Lines
                          through
                          /content/activity/

  2026-12-22              List the channels of    Project stakeholders
                          the log through
                          v1/activity.log.channels

  2026-12-22              Read the log through    Project stakeholders
                          the port LogReader with
                          keyset paging; name the
                          two permissions; index
                          level and channel

  2026-12-21              Log failures as         Project stakeholders
                          structured values;
                          stack traces only for
                          unrecoverable errors;
                          failures never nest
                          (ADR 037)

  2026-12-21              Grant the views through Project stakeholders
                          two permissions of an
                          Activity feature

  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
