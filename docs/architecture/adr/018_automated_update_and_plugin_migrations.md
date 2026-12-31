# ADR 018: Automated Update and Plugin Migrations

-   **Number:** 018
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [013_plugin_lifecycle_and_dependencies.md](./013_plugin_lifecycle_and_dependencies.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md)

**Plugin parts deferred:** The implementation of the plugin parts of
this decision was removed on 2026-12-21. They return once the plugin
boundary is redesigned for typed failures instead of exceptions. The
parts for the core stay as described.

## Context

Core and plugin releases may introduce database schema changes. The
package manager must coordinate package installation with migration
execution and activation, including cases where a migration fails.

## Decision Drivers

-   Run required migrations as part of updates and plugin installation.
-   Avoid enabling code against an incompatible schema.
-   Provide clear failure states and recovery guidance.
-   Keep migration execution controlled and auditable.

## Considered Options

### Option 1: Package lifecycle orchestrates migrations

The package manager invokes the migration subsystem at defined points
during install/update.

**Advantages:**

-   Consistent workflow.
-   Migrations are part of release lifecycle.

**Disadvantages:**

-   Requires explicit ordering and failure-state handling.

### Option 2: Plugins run migrations at application startup

Each plugin checks and applies schema changes when loaded.

**Advantages:**

-   Can appear convenient for plugin authors.

**Disadvantages:**

-   Unexpected runtime schema changes.
-   Difficult to coordinate and diagnose.

### Option 3: Manual migrations

Require administrators to run database scripts separately.

**Advantages:**

-   Simple updater implementation.

**Disadvantages:**

-   Poor user experience and high risk of missed steps.

## Decision

The package lifecycle must orchestrate migrations. New packages are
verified and staged first; required migrations are then run through the
central migration subsystem before the new code or plugin is activated.
Normal application requests must not trigger untracked schema changes.
Failures must stop activation and produce actionable diagnostics.

### Silent updates

Updates run without administrator involvement, in automatic mode
(PRD 003) or after an administrator starts one in manual mode. The
steps run as scheduled work (ADR 033):

1.  Check, download, verify, and stage the package (ADR 016, ADR 017)
    in the background while the site works normally.
2.  Pause the installation: from here until the switch, requests do
    not touch the database.
3.  Take a snapshot of the database in `tmp/` of the data directory
    (ADR 019). A plugin installation or update covers only the plugin's
    own tables. The log table is never part of a snapshot, so a restore
    keeps the entries that explain a failure (ADR 035).
4.  Run the migrations: core first, then plugins in dependency order
    (ADR 007).
5.  Activate the new code. The first request on it runs the health
    check of ADR 017, which warms the caches of the new generation.
6.  End the pause once the health check passes.

**Who starts an update:** in automatic mode the next scheduled run does.
In both modes an administrator can start the update that the Updates
page shows, also one that failed; each start is one attempt. In manual
mode nothing else starts one, so a failed update waits for the
administrator instead of the next automatic attempt. A started update
runs to its end in either mode.

**The mode** is one setting of the installation, automatic by default.
Administrators change it on the Updates page. It decides only whether an
update that waits starts by itself, so a change never stops an update
that is requested or under way.

**The page drives the steps:** while the Updates page is open during an
update, it triggers the next step itself, one trigger at a time, and
asks every two seconds where the update stands. The update does not
depend on it: when the page is closed, the other triggers of ADR 033
continue the work.

**The pause** is a short automatic state, typically seconds, never set
by hand. Visitors see a short notice page that the site is being
updated; the API answers `503` with `Retry-After` (ADR 032), and the SPA
retries. The pause ends in every outcome.

**On failure** the workflow restores the snapshot, reactivates the
previous code release (ADR 017), ends the pause, and records the
outcome. The installation keeps running on the previous version.

**Notification:** successful updates and single failures are recorded
only in the activity log. When the same update fails three times
(configurable), automatic retries of it stop and administrators receive
one e-mail (ADR 031). Routine events never show notices that ask
administrators to act.

## Rationale

A central orchestrator can coordinate core and plugin migrations,
maintain migration history, and prevent code from becoming active when
its required schema is missing.

## Consequences

### Positive Consequences

-   Predictable installation and update behavior.
-   Centralized migration logs and status.
-   Plugins follow the same schema lifecycle as core.

### Negative Consequences / Trade-offs

-   A failed migration can leave the database in an intermediate state.
-   Filesystem rollback does not automatically reverse database changes.

### Neutral Consequences

-   Migration order must account for core prerequisites and plugin
    dependencies.

## Implementation Notes

Define preflight checks, migration ordering, transaction behavior where
supported, backup hooks, failure states, and post-migration activation.
Report migration failures clearly. Snapshot export and import run in
chunks across several steps where time limits require it, like the
installer's steps (ADR 025). Prefer forward fixes over automatic destructive down
migrations.

First implementation (proposed overnight, pending review):

-   Two scheduled jobs (ADR 033): `packages.update-check` every six
    hours and `packages.update-run` every minute. The run works through
    the steps download, extract, check, place, pause, snapshot, migrate,
    activate, and verify, and saves its progress after each step in the
    `packages_update` table. A step that was started but never saved
    counts as failed, so no step runs twice.
-   A failure before the pause removes the staged files and leaves the
    site untouched. A failure after the pause restores the snapshot,
    reactivates the previous code release or plugin version, and ends
    the pause. In automatic mode a failed update is retried after one
    hour; in both modes it is abandoned after three attempts.
-   The e-mail to administrators and the entries in the activity log are
    not built yet. Until then, the technical log (ADR 035) records every
    start, failure, and completion, and the Updates page, its badge, and
    the start page show an update that needs an administrator (PRD 003).
-   A failure is stored with its step and time in the saved progress and
    with its technical text in `last_error`, so the Updates page
    (PRD 003) can explain it. For a failure stored before this, the step
    is read from the start of the text, and the time is that of the last
    change.
-   The check records the newest version whose PHP requirement the server
    meets, or the newest version at all if none fits. The run never
    starts an update that needs another PHP version, so it uses up no
    attempts; the Updates page names the version it needs. An update
    that a newer version had superseded is opened again, with all its
    attempts, once it is the version to install.
-   A start by an administrator sets the state `requested`, which the
    run starts in both modes. It is one conditional change of the row
    without a lock, so it never waits for a run. The check marks an
    update as superseded only while nobody has requested it, so neither
    overwrites the other. The operation then runs the first step at
    once, or, if another run holds the lock, asks the scheduler to run
    the job at the next trigger (ADR 033).
-   Only the update that the Updates page shows can be started. The
    operation refuses one that a newer version replaced, one that runs
    already, and one that needs another PHP version.
-   The mode is stored as `mode` in `config/updates.php` (ADR 019), with
    the value `automatic` or `manual`. Without the file it is automatic.
    `v1/packages.updates.mode.save` replaces the whole file, so saving
    also repairs one that cannot be read.
-   A change to automatic asks the scheduler to run
    `packages.update-run` at the next trigger, also while cron runs
    (ADR 033). It keeps the failed attempts and the time of the next
    one: a failed update waits for that time, and an abandoned one for an
    administrator.
-   If the mode cannot be read, no update starts by itself; one that is
    requested or already runs continues.
-   The Updates page relies only on the installed version to see that an
    update succeeded, because the answer may come from the new version
    while the page still belongs to the old one. It then loads itself
    again. A `503` with `Retry-After` is the pause, which the page
    receives at once instead of waiting for its end (ADR 051).
-   The snapshot is one JSON lines file in `data/tmp/updates/<id>/`,
    guarded by a leading `<?php exit; ?>` line. A core update snapshots
    all tables except the log, the scheduler state, and the update
    tables; a plugin update only the plugin's own tables. The snapshot
    is not yet split across several requests.
-   The compile check always parses each file with `token_get_all()`
    and `TOKEN_PARSE`, which finds syntax errors but no compile-time
    errors; the smoke test after activation catches those.
-   A testing deployment does not have to wait for the next check: it
    can force `packages.update-check` and then `packages.update-run`
    through `v1/system.jobs.run` (ADR 033).

## Security Considerations

Only execute migrations from verified packages and under an
appropriately restricted database account. Log migration identity and
outcome without logging sensitive data.

## Open Questions

-   [x] Should an update run in maintenance mode while migrations
    execute? Yes, as a short automatic pause from snapshot to switch,
    never set by hand.
-   [x] What is the recovery procedure for a partially applied
    non-transactional migration? Restore the snapshot taken before
    migrating and reactivate the previous code release.

## References

-   007_database_schema_and_migrations.md
-   013_plugin_lifecycle_and_dependencies.md
-   017_application_update_and_rollback_strategy.md
-   019_persistent_installation_storage.md
-   031_mail.md
-   032_rpc_api_conventions.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Let administrators      Project stakeholders
                          choose the mode; record
                          where it is stored
  2026-12-31              Let administrators      Project stakeholders
                          start an update in both
                          modes; let the Updates
                          page drive the steps
  2026-12-31              Store the step and      Project stakeholders
                          time of a failure;
                          select the newest
                          version that fits the
                          PHP version
  2026-12-22              Check staged files for  Project stakeholders
                          syntax only
  2026-12-21              Let a testing           Project stakeholders
                          deployment force the
                          check and the run
  2026-12-21              Mark the plugin parts   Project stakeholders
                          as deferred
  2026-12-21              Record the first        Project stakeholders
                          implementation
                          (proposed overnight,
                          pending review)
  2026-12-20              Keep the log table out  Project stakeholders
                          of snapshots; end the
                          pause after the health
                          check
  2026-12-20              Run updates silently    Project stakeholders
                          with a short pause,
                          snapshot, and automatic
                          recovery; run as
                          scheduled work
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
