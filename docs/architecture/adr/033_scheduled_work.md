# ADR 033: Scheduled Work

-   **Number:** 033
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [025_installation_process.md](./025_installation_process.md);
    [026_source_layout.md](./026_source_layout.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md)

## Context

Some work must run without a user asking for it: update checks and
silent updates (ADR 018), cleanup of expired sessions and links
(ADR 030), and retention of logs. Shared hosting offers no long-running
process (ADR 005), and server-side code must not trigger work by
requesting its own instance (ADR 024).

The target hosts differ:

-   Strato offers cron on its older platform from "Hosting Plus" upward,
    limited to 15 minutes per run, but not yet on its new platform.
-   Hetzner Webhosting offers cron through its cron manager.
-   Finishing a request after the response is sent
    (`fastcgi_finish_request`) exists only under PHP-FPM; LiteSpeed has
    an equivalent. Which one a host uses is not known in advance.

Administrators of association sites are rarely technical and should not
need to set anything up.

## Decision Drivers

-   No setup by administrators.
-   Works on every supported host, including hosts without cron.
-   Visitors never wait for background work.
-   No loopback requests.

## Considered Options

### Option 1: Cron only

**Advantages:**

-   Reliable timing.

**Disadvantages:**

-   Not available on every target host; needs setup by administrators.

### Option 2: Work after the response of ordinary requests

**Advantages:**

-   No setup; work happens while the site is used.

**Disadvantages:**

-   Only on PHP-FPM and LiteSpeed. Keeps a PHP worker busy during the
    work.

### Option 3: Background request from the visitor's browser

When work is due, the page includes a small script that sends one
background request to the instance.

**Advantages:**

-   Works on every host. The request comes from the browser, not from
    the server.

**Disadvantages:**

-   Needs a browser with JavaScript; adds a script to pages while work
    is due.

## Decision

Combine the options, detected at runtime, so that no setup is needed:

1.  **After the response (option 2)** where the runtime supports it.
2.  **Browser background request (option 3)** otherwise.
3.  **Cron (option 1)** as an optional addition. When cron runs,
    request-based triggers back off.

The installer's preflight (ADR 025) and the system settings show which
trigger is in use. Cron appears in the system settings as an optional,
more reliable setup with copy-paste instructions. It is never required
and never announced through notices.

### Core module `Scheduler`

-   `Scheduler` is a PHP core module in the data access layer. It uses
    `Configuration`, `Logging`, `Clock`, and `Database`.
-   Jobs implement an interface of its public API with a stable ID, an
    interval, and a run method that receives a time budget. Features
    provide jobs; `App/Composition` registers them.
-   **Due check:** an ordinary request reads one timestamp to decide
    whether any job is due. It does nothing else when nothing is due.
-   **One runner:** a lock in the database allows only one run at a
    time. A stale lock expires.
-   **Time budget:** a run stops starting new work after its budget,
    20 seconds by default and always below `max_execution_time`. Long
    work, such as an update with its snapshot, runs in steps with saved
    progress and continues with the next trigger.
-   **Failures** are logged per job and retried with increasing delay.

### Expiring rows

Data that only needs deleting after a while is not cleaned up by a job
per table. It expires, similar to TTL indexes in MongoDB. MariaDB and
MySQL have no TTL indexes, and their event scheduler is usually not
available on shared hosting, so the application does the deletion:

-   **Expiry column:** an expiring row carries an `expires_at` timestamp,
    set when the row is written, with an index on it.
-   **Declaration:** features declare their expiring tables, with the
    name of the expiry column, through the `Scheduler` public API;
    `App/Composition` registers the declarations, like jobs.
-   **One expiry job:** a single job deletes rows whose expiry has passed
    from every declared table, in small batches within its time budget.
-   **Reads ignore expired rows:** repositories filter on the expiry
    column, so correctness never depends on when the job last ran, for
    example when it runs late on a host without cron.

### Triggers

-   **After the response:** the front controllers send the response,
    then call `fastcgi_finish_request` or `litespeed_finish_request`,
    whichever exists, and run due work.
-   **Browser background request:** when work is due and neither
    function exists, rendered pages and the SPA include a small script
    that sends `POST /api/v1/system.tick` with `fetch` and `keepalive`.
    Public pages contain this script only while work is due. The
    operation needs no permission, does nothing unless work is due, and
    passes the `Origin` check of ADR 030.
-   **Cron:** a CLI script in the code directory runs due work with the
    same lock and budget.
-   During the update pause (ADR 018), the notice page itself triggers
    the next step, so an update never stalls halfway.

## Rationale

No single trigger works on every target host without setup. Detecting
the runtime and falling back to the browser covers all of them and
keeps administrators out of the loop. Cron stays available for hosts
and administrators who want reliable timing.

Without cron, work runs only when someone uses the site. For daily
update checks and cleanups that is enough: a site nobody visits does
not need urgent updates, and the first visitor starts them.

## Consequences

### Positive Consequences

-   No setup on any host.
-   One scheduler for all background work, with one lock and budget.

### Negative Consequences / Trade-offs

-   Timing is approximate without cron.
-   Work after the response keeps one PHP worker busy for up to the
    budget.
-   Public pages carry a small script while work is due on hosts
    without PHP-FPM or LiteSpeed.

### Neutral Consequences

-   The system settings need a short explanation of the optional cron
    setup.

## Implementation Notes

-   The due check must be cheap enough for every request; cache the
    next due time in memory for the request.
-   The `system.tick` operation belongs to `app`, which composes the
    scheduler; it is part of the spec like every other operation.

### Implementation Details

Proposed overnight, pending review:

-   **Due time:** the cached due time is `tmp/scheduler.php` in the data
    directory (ADR 019): the time the next job is due, a fingerprint of
    the registered job IDs and intervals, and the time cron last ran. A
    request reads it once and does nothing else while no job is due. A
    missing or unreadable file, or a changed fingerprint, for example
    after an update adds a job, makes work due. The job states in the
    table `core_scheduler_job` stay authoritative; only a run reads
    them.
-   **Lock:** one row in `core_scheduler_lock` with the holder's token
    and an expiry of the budget plus 5 minutes. A runner takes it with a
    conditional `UPDATE`; a stale lock is taken over once it has
    expired, and a stale holder cannot release its successor's lock.
-   **Budget:** 20 seconds, but always ending 5 seconds before
    `max_execution_time`, counted from the start of the request. The
    command line has no limit, so the cron script gets the full budget.
-   **Retries:** a failed job is due again after 1 minute, doubling with
    every further failure, at most a day. A job that returns "more work"
    is due again at the next trigger. If the scheduler itself fails, for
    example without its tables, requests try again after 1 minute.
-   **Failed jobs:** a job that fails logs the details itself and
    returns a failure (ADR 037); the scheduler records it and the other
    due jobs still run. A bug, an `Unrecoverable`, is not caught by the
    scheduler: it ends the run after the lock is released.
-   **Cron back-off:** while cron has run within the last hour, request
    triggers leave the work to it. This does not hold for begun work and
    requested jobs: otherwise an update would stand still between two
    cron runs, even during its pause.
-   **Requested jobs:** `runSoon()` makes a job due at the next trigger,
    whatever its interval, for example when an administrator starts an
    update while another run holds the lock. Each requested job has a
    small file in `tmp/`, which a run deletes right before it starts the
    job. A job that the budget does not reach therefore stays requested,
    and one requested during a run is not forgotten. The due check looks
    for these files too.
-   **Expiry job:** `core.expiry` runs hourly and deletes expired rows in
    batches of 500. Declared tables: `core_log` (ADR 035),
    `core_mail_send_log` (ADR 031), `access_session`,
    `access_login_attempt` (ADR 030), `access_device` (ADR 046),
    `files_activity` (ADR 040), `website_form_submission` (ADR 023), and
    `performance_hourly` and `performance_peak` (ADR 045).
-   **Feature jobs:** `packages.update-check` and `packages.update-run`
    (ADR 018), `files.orphan-sweep`, weekly, which deletes stored
    files of the Dateiablage without a node (ADR 040), and
    `system.performance-check`, every 15 minutes, which checks the
    performance budgets (ADR 045).
-   **Triggers:** the kernel runs due work after `fastcgi_finish_request`
    or `litespeed_finish_request`, never before the setup is finished.
    The cron script is `backend/bin/kcms-cron.php [<paths file>]`; it
    refuses every SAPI but the command line. `v1/system.tick` belongs to
    the `System` feature rather than to `app`, because every operation
    is routed through a feature's API entry; it runs due work during the
    request and stays available during the update pause, so the pause
    notice can trigger the next step. Administrators can run the due
    jobs at once with `v1/system.jobs.run` and the permission
    `system.jobs.run`.
-   **Forced jobs:** `v1/system.jobs.run` also accepts a list of job
    IDs. The listed jobs run now, due or not, in the listed order and
    each once, under the same lock and budget, and their log entries are
    marked as forced. An unknown ID refuses the whole run. It is a
    developer tool, for example for a testing deployment that forces
    `packages.update-check` and then `packages.update-run` after a new
    build instead of waiting up to six hours. The intervals stay
    constants.
-   **Not yet:** the script that pages and the SPA include while work is
    due on hosts without PHP-FPM or LiteSpeed, and the display of the
    trigger in use in the preflight and the system settings.

## Security Considerations

-   `system.tick` is callable anonymously. It must not reveal which jobs
    exist or their state, and must not start work that is not due.
-   The cron script refuses to run through the web server.

## Open Questions

-   [x] Which interval does each initial job use? The expiry job runs
    hourly and covers stale applications, expired link tokens and
    sessions, login throttling records, and logs past their retention,
    including the mail send log. The update check runs every 6 hours, so
    a security release reaches most installations the same day.
    Intervals are constants of the jobs, not settings.

## References

-   [STRATO FAQ: Cron Jobs](https://www.strato.de/faq/article/935/Kann-ich-bei-STRATO-auch-Cron-Jobs-einsetzen.html)
-   [Hetzner Cron Job Manager](https://docs.hetzner.com/konsoleh/account-management/configuration/cronmanager)
-   [Blackfire: fastcgi_finish_request() – Advantages and Pitfalls](https://blog.blackfire.io/?p=5037)
-   018_automated_update_and_plugin_migrations.md
-   024_no_loopback_requests.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Keep a requested job    Project stakeholders
                          until it starts
  2026-12-31              Run requested jobs at   Project stakeholders
                          the next trigger;
                          continue begun work
                          while cron runs
  2026-12-29              Declare the messages    Project stakeholders
                          of the contact form as
                          expiring table
  2026-12-24              Declare the devices as  Project stakeholders
                          an expiring table
  2026-12-23              Add the performance     Project stakeholders
                          check job; declare the
                          performance tables as
                          expiring tables
  2026-12-22              Declare the Files       Project stakeholders
                          activity log as
                          expiring table; add the
                          orphan sweep job
  2026-12-22              Declare the mail send   Project stakeholders
                          log as expiring table
  2026-12-21              Return failures from    Project stakeholders
                          jobs instead of
                          throwing (ADR 037)
  2026-12-21              Force listed jobs       Project stakeholders
                          through
                          `v1/system.jobs.run`
  2026-12-21              Record the scheduler    Project stakeholders
                          implementation details
                          (proposed overnight,
                          pending review)
  2026-12-20              Expire rows through one Project stakeholders
                          job; set the initial
                          intervals
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
