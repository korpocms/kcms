# ADR 045: Performance Measurement

-   **Number:** 045
-   **Status:** Proposed
-   **Date:** 2026-12-23
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [006_database_abstraction_and_orm.md](./006_database_abstraction_and_orm.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [033_scheduled_work.md](./033_scheduled_work.md);
    [035_logging.md](./035_logging.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [043_search_across_features.md](./043_search_across_features.md);
    [044_text_matching_on_shared_hosting.md](./044_text_matching_on_shared_hosting.md)

## Context

KCMS has no performance figures. Whether a request is slow is a guess,
both on a developer's machine and on an association's shared host.

The global search of PRD 011 makes this pressing. It sends one
`omnisearch.query` request per debounced keystroke, and ADR 044 matches
text in PHP at query time. ADR 044 takes its next steps, such as a
cache of readable folders or a trigram table, only when measurements
show the need. ADR 043 defers measuring `omnisearch.query` to this ADR.

The constraints:

-   Production runs on ordinary shared hosting (ADR 005): PHP and the
    database only, no long-running process, no agent, and no external
    monitoring service. Hosts allow few parallel PHP workers, so a slow
    request also blocks others.
-   Every request already passes through `Kernel::handle`, which sends
    the response, ends it for the client where the runtime allows, runs
    due work (ADR 033), and flushes the log (ADR 035).
-   `ApiRouter::handle` already writes one `info` entry per API request
    with method, operation, and status (ADR 032).
-   All database access goes through the Doctrine DBAL connection of
    core `Database` (ADR 006), which supports middleware around the
    driver.
-   Timings can reveal whether a hidden record exists (ADR 039).

## Decision Drivers

-   Answer "is it slow, and where" with numbers, on the real host.
-   No new process, service, or server configuration (ADR 005).
-   Measuring must cost little: no extra work before the response.
-   No query text or personal data in the figures.
-   No new timing side channel for ordinary users (ADR 039).
-   No module cycles (ADR 026).

## Considered Options

### Where the figures go

#### Option 1: Request log entry and hourly aggregates

Add the figures to the existing request log entry, and keep one row per
operation and hour with counts and a latency histogram.

**Advantages:**

-   Single requests stay traceable through the correlation ID.
-   Percentiles over days are cheap to read from a few hundred rows.

**Disadvantages:**

-   One more write per request, and a new table.

#### Option 2: Request log entry only

**Advantages:**

-   No new table.

**Disadvantages:**

-   Percentiles need a scan of the JSON context of many log rows: slow
    and imprecise, and limited to the log's retention.

#### Option 3: Slow-request log only

Log only requests above a threshold.

**Advantages:**

-   Almost no cost.

**Disadvantages:**

-   No baseline and no percentiles, so a gradual slowdown stays
    invisible until it crosses the threshold.

### How budgets are checked

#### Option 1: Benchmark in CI

**Advantages:**

-   A regression is caught before it is merged.

**Disadvantages:**

-   Timings on shared CI runners vary, so a hard limit is flaky or must
    be set too loose to matter.

#### Option 2: Manual benchmark and production warnings

A benchmark script that developers run by hand, and a warning in the log
when an hour's p95 in production exceeds a budget.

**Advantages:**

-   No flaky gate.
-   The warning comes from the hosts that matter.

**Disadvantages:**

-   A regression may reach a release before anyone notices.

## Decision

Measure every request in `Kernel::handle`. Add the figures to the
request log entry and keep hourly aggregates per operation in the
database. Developers check budgets with a manual benchmark script;
production logs a warning when a budget is exceeded.

### What is measured

Per request:

| Figure | Source |
|---|---|
| Operation | See "Operation keys" |
| Status class | `2xx`, `3xx`, `4xx`, or `5xx` |
| Total duration | From the start of the front controller to the response being sent, in milliseconds |
| Database time | Sum of the durations of all statements, in milliseconds |
| Query count | Number of statements sent to the database |
| Peak memory | `memory_get_peak_usage()` when the response is sent, in KiB |

-   Work that runs after the response, such as due scheduled work and
    the log flush, is not part of the request's duration. Each job run
    logs its own duration in its log entry (ADR 033).
-   The database figures come from a DBAL middleware in core
    `Database`, which counts statements and adds up their time. It
    never sees or keeps the SQL text or parameters beyond the call.

### Operation keys

Aggregates are grouped by a fixed key, never by a path or a value from
the request, so their number stays small and they hold no personal
data:

-   API: the operation ID, such as `v1/omnisearch.query`.
-   An API request that names no registered operation: `api:unknown`.
-   Public pages: `page`.
-   Calendar feeds: `feed`.
-   Content delivery: `content:<owner prefix>` (ADR 041).

### Request log entry

The request log entry of ADR 032 gains the figures in its `context`:
`durationMs`, `databaseMs`, `queries`, and `peakMemoryKb`.

-   It is written at `warning` instead of `info` when the duration
    exceeds the operation's budget. Slow requests are found by filtering
    the technical view by level.
-   Entries for public pages, feeds, and content use the same figures.

### Hourly aggregates

A table holds one row per hour (UTC) and operation key:

| Column | Content |
|---|---|
| `hour`, `operation` | Primary key |
| `requests`, `server_errors` | Count of requests and of `5xx` answers |
| `duration_sum`, `duration_max` | Total duration in ms |
| `bucket_*` | Histogram of the total duration, fixed bounds |
| `database_sum`, `queries_sum` | Database time in ms and query count |
| `memory_max` | Peak memory in KiB |
| `expires_at` | `hour` plus the retention (ADR 033) |

-   **Histogram bounds:** 25, 50, 100, 200, 300, 500, 1000, 2000, 5000
    ms, and above. p50 and p95 are read from the buckets by linear
    interpolation inside the bucket. The bounds are fixed, so rows of
    different hours add up.
-   **Write:** one `INSERT … ON DUPLICATE KEY UPDATE` per request, which
    both MariaDB and MySQL support. It runs after the response has been
    sent, next to the log flush, outside any transaction.
-   **Row creation:** requests create the rows themselves; nothing runs
    between requests. The first request of an operation in an hour
    inserts the row, and every later one in that hour adds to it. A row
    is never closed: the next hour's first request starts a new row.
    The hour is the hour in which the request started.
-   **Hours without requests:** have no row. A missing row means zero
    requests, which is correct, so the figures never depend on a
    steady stream of visitors.
-   **Failure:** a failed write is logged as a warning and never changes
    the response. Without a configured or reachable database, such as
    during installation (ADR 025), no aggregate is written.
-   **Retention:** rows expire after **90 days**, removed by the expiry
    job of ADR 033. The retention is configurable.
-   **Update snapshots:** the table is excluded from the snapshot of an
    update (ADR 018), so a restore keeps the figures that show what the
    update changed.

### Server-Timing header

Responses carry a `Server-Timing` header with the total duration, the
database time, and the query count, for the browser's developer tools:

```text
Server-Timing: app;dur=184.2, db;dur=61.5;desc="14 queries"
```

-   It is sent only when debug mode is on in the installation
    configuration (ADR 019) or when the request's principal holds
    `activity.log.read`, the permission of the technical view
    (ADR 035).
-   Other users never get it, so exact timings and query counts add no
    side channel to the one ADR 039 accepts.
-   The figures are taken just before the header is written, so they
    end slightly before the response is sent.

### Budgets

-   A budget is a p95 of the total duration in milliseconds.
-   An API entry may declare its budget next to its operation; every
    other operation key has the default budget of **1000 ms**.
-   `v1/omnisearch.query` has a budget of **300 ms**.
-   Uploads (`v1/files.upload`), content delivery (`content:*`), and
    calendar feeds (`feed`) have no budget: they take as long as the
    file or feed is large. Their figures are still recorded.
-   No other operation has its own budget yet; one is added when the
    figures show the need.
-   **Production check:** a scheduled job (ADR 033) compares the
    aggregates with the budgets. For every operation whose p95 in an
    hour exceeds its budget, with at least **20** requests in that hour,
    it logs one `warning` on the channel `performance` with the
    operation, hour, p95, budget, and request count. It is not an
    activity event; it is for those who read the technical view.
-   **Checked-hour marker:** the job does not assume that it runs every
    hour. On a quiet site without cron it may not run for days.
    `Performance` stores the last hour already checked in the database
    next to the aggregates. Each run checks every complete hour after
    the marker that has rows, oldest first, and moves the marker forward
    after each hour. A late run catches up; no hour is checked twice,
    and a run stopped by its time budget continues from the marker.
-   **Complete hour:** an hour counts as complete 5 minutes after it
    ends, so requests that started in it and write after the full hour
    are included.
-   **Missed hours:** hours whose rows expired before any run checked
    them are skipped without a warning; the marker moves past them.
-   **First run:** without a marker, the job starts with the hour before
    the current one, so a new installation does not warn about hours
    before it ran.
-   **Benchmark:** a CLI script in the code directory, run by hand in
    the PHP container. It seeds a fixture installation at the size of a
    large association, calls the operations in-process through the
    kernel as the integration tests do (no loopback, ADR 024), and
    prints p50, p95, maximum, and query count per operation against its
    budget. It exits with a non-zero status when a budget is exceeded.
    Developers run it before a release and when they change search or
    another operation on the budget list. It is not a CI gate.

### Who sees the figures

-   **Developers:** the `Server-Timing` header, the request log
    entries, and the benchmark.
-   **Administrators:** a performance tab in the screen of the
    `Activity` feature (ADR 035) shows per operation the request count,
    p50, p95, maximum, server errors, average database time and query
    count, and the budget, for a chosen time range.
-   It needs `activity.log.read`; no new permission.
-   The `Activity` feature reads the aggregates through a read port, as
    it reads the log. The tab is not part of the first development
    release; measuring runs from the start, so figures exist when it
    arrives.

### Privacy

-   The aggregates hold operation keys, hours, counts, and durations:
    no query text, no parameters, no paths, no user IDs, no IP
    addresses.
-   The request log entry keeps the content rules of ADR 035; the new
    fields are numbers only.

## Rationale

Option 1 for storage is the only one that answers both questions the
search design raises: "how slow is `omnisearch.query` on this host over a
week" (aggregates) and "why was this one request slow" (the log entry
with its correlation ID). The extra write happens after the response,
so the user does not wait for it, and it touches one small row.

A histogram with fixed bounds gives percentiles from summed rows without
storing single durations. Its precision, one bucket, is enough to tell
120 ms from 400 ms, which is the decision ADR 044 needs.

The budget check runs where the numbers are real. A CI gate would
measure CI runners, whose timings say little about an association's
host and vary from run to run. The manual benchmark gives developers
the same figures on demand, with the same fixture each time.

The `Server-Timing` header is limited to debug mode and to readers of
the technical view, because those already see the request log with the
same figures, so it reveals nothing new to them.

## Consequences

### Positive Consequences

-   ADR 044's next steps can be decided on measured p95 values.
-   Slow requests appear as warnings in the existing technical view.
-   Administrators can show their host's figures when they report a
    problem.

### Negative Consequences / Trade-offs

-   One extra database write per request, after the response. On hosts
    without `fastcgi_finish_request` or `litespeed_finish_request`, the
    PHP worker stays busy for that write before it takes the next
    request.
-   Concurrent requests to the same operation in the same hour update
    the same row; the row lock is held only for the upsert.
-   Percentiles are approximate within one histogram bucket.
-   A regression can reach a release if nobody runs the benchmark.

### Neutral Consequences

-   Durations measured in the PHP process do not include network time or
    the browser's rendering; the browser's developer tools show those.

## Implementation Notes

-   **Module:** a core module `Performance` holds the request
    measurement, the histogram, and two ports: a sink for aggregates
    and a reader. It depends only on `Clock`. `Database` implements both
    ports on the aggregate table and provides the DBAL middleware;
    `App/Composition` wires them, as for logging (ADR 035).
-   **Start time:** the front controllers record `hrtime(true)` as their
    first statement and pass it to the kernel.
-   **Budget declaration:** the API entry of an operation (ADR 032)
    carries an optional budget; the benchmark and the production check
    read the same declaration.
-   **Migration:** the aggregate table and the checked-hour marker come
    with a versioned migration (ADR 007). The aggregate table is
    declared as an expiring table (ADR 033).
-   **Benchmark fixture:** its size is defined once, for example 1,500
    members, 60 semesters, and 20,000 files and folders, and grows when
    PRDs describe larger associations.

## Security Considerations

-   The `Server-Timing` header is sent only to principals that may read
    the technical log, or in debug mode, so timings do not widen the
    side channel ADR 039 accepts.
-   The performance tab is guarded in PHP by `activity.log.read`
    (ADR 027); hiding the tab is not access control.
-   Operation keys come from the registry or a fixed list, never from
    request input, so a caller cannot fill the table with arbitrary
    rows. Unknown API operations share the key `api:unknown`.
-   No personal data, query text, or secrets enter the aggregates.

## Open Questions

None at the moment. Decided when the draft was discussed:

-   Aggregates are kept for 90 days. No screen or check uses older
    figures, and a slowdown after an update shows within days.
-   The frontend does not measure the time from keystroke to rendered
    results; it would need an operation that receives figures from
    browsers. The server's figures and the `Server-Timing` header are
    enough for now.
-   Only `v1/omnisearch.query` has its own budget; uploads, content
    delivery, and feeds have none.

## References

-   PRD 011, Suche
-   W3C Server Timing: <https://www.w3.org/TR/server-timing/>
-   Doctrine DBAL middlewares:
    <https://www.doctrine-project.org/projects/doctrine-dbal/en/latest/reference/architecture.html#middlewares>

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-23              Name the search         Project stakeholders
                          operation
                          `omnisearch.query`
                          (ADR 043)

  2026-12-23              Keep aggregates 90      Project stakeholders
                          days; exempt uploads,
                          content, and feeds
                          from budgets; no
                          browser figures

  2026-12-23              Create aggregate rows   Project stakeholders
                          from requests only;
                          check budgets from a
                          checked-hour marker so
                          late runs catch up

  2026-12-23              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
