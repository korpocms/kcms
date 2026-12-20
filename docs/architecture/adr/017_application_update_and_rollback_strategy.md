# ADR 017: Application Update and Rollback Strategy

-   **Number:** 017
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md)

## Context

Installations should be able to update themselves by fetching and
installing a release archive. Shared hosting may not provide symlink
permissions, shell access, or sophisticated deployment tooling.
Interrupted updates must not unnecessarily destroy a working
installation.

## Decision Drivers

-   Avoid partially overwritten application releases.
-   Preserve installation-owned data and configuration.
-   Support recovery from failed updates.
-   Work within shared-hosting filesystem constraints.

## Considered Options

### Option 1: Staged release activation

Download and verify into a staging/release directory, validate, then
switch the active release.

**Advantages:**

-   Minimizes downtime and supports rollback when filesystem layout
    permits.

**Disadvantages:**

-   Symlink or atomic rename support may not be available on all
    hosting.

### Option 2: In-place file replacement

Overwrite the current application files after downloading the archive.

**Advantages:**

-   Simple and compatible with many hosting layouts.

**Disadvantages:**

-   Interruption can leave a mixed or broken release.
-   Rollback is harder.

### Option 3: Manual administrator deployment

Require the operator to upload and replace files.

**Advantages:**

-   Avoids implementing a self-updater.

**Disadvantages:**

-   Does not meet the desired WordPress-like update experience.

## Decision

Use staged updates wherever hosting capabilities permit: download and
verify the package, extract to a staging location, validate contents,
run required pre-activation checks, and activate only after staging
succeeds. The design must also define a safe fallback for hosts without
symlink or atomic directory-switch support. Persistent storage and
installation configuration are never part of replaceable release
contents.

The updater never installs a package version from a repository that is
lower than or equal to the installed version. This blocks attacks that
offer an older, validly signed package with known vulnerabilities.
Restoring the previous release that the installation kept locally
during an update is a rollback, not a downgrade, and is not affected
by this rule.

### Health checks

Health checks run in-process in two stages. The server never requests
its own site over HTTP (ADR 024), and no administrator's browser is
involved, because updates run silently (ADR 018).

1.  **Before the switch, in staging:** the update job checks that the
    new release's PHP requirements are met and compiles every PHP file
    without running it where opcache allows (`opcache_compile_file`).
    Syntax errors and missing extensions stop the update before
    anything changes.
2.  **After the switch, while the site is still paused:** the update job
    has loaded the old release's classes and cannot test the new code,
    so the check runs in the next request, the first one that loads the
    new release. The notice page's tick (ADR 033) provides that request.
    It finds the update in the state *verifying* and runs a smoke test:
    the application starts, the database connects, migration versions
    match the code, the caches warm, the homepage renders, and one API
    operation dispatches, all in-process.
    -   **Pass:** the pause ends and the previous release is deleted.
    -   **Failure:** an exception, or a fatal error caught by a shutdown
        handler registered first, rolls the update back as defined in
        ADR 018.
    -   **No answer:** if the update stays in *verifying* past a timeout,
        for example because the front controller itself fails, the next
        tick rolls it back.

Visitors therefore see the old version, the notice page, or a verified
new version, never an untested one. Failures that appear only in the
browser, such as a broken JavaScript bundle, are reported through
frontend logging (ADR 035) and do not trigger a rollback.

## Rationale

Staging reduces the chance that a failed download or extraction destroys
the current application. A documented fallback acknowledges the
limitations of shared hosting rather than assuming VPS-level deployment
capabilities.

## Consequences

### Positive Consequences

-   Safer updates than direct overwrite.
-   Potential for rollback to a prior code release.
-   Clear separation between release files and persistent data.

### Negative Consequences / Trade-offs

-   Requires temporary disk space for old and new releases.
-   Database changes may not be reversible even when code is rolled
    back.
-   Atomic activation cannot be guaranteed on every host.

### Neutral Consequences

-   The exact release directory layout and activation strategy depend on
    hosting filesystem capabilities.

## Implementation Notes

Maintain release identity and update state. Verify package contents
before activation. Preserve the previous release until post-update
health checks complete. Back up the database before migrations when
feasible. Do not promise automatic rollback of destructive database
migrations; define recovery and forward-fix procedures.

## Security Considerations

Restrict updater operations to authorized administrators. Prevent
archive path traversal and symlink attacks. Ensure staging directories
are not publicly executable or browsable. Keep update logs free of
secrets.

## Open Questions

-   [x] What minimum writable disk space is required for updates? None
    is checked in advance; free space often cannot be read reliably on
    shared hosting. The update tries and fails gracefully: download and
    staging run before the pause (ADR 018), so a full disk there only
    cleans up and leaves the site untouched; a full disk while taking
    the snapshot ends the pause before anything changed. The failure
    follows the normal path of a failed update.
-   [x] What health checks can run reliably on shared hosting? A
    compile check in staging and a smoke test in the first request on
    the new code, both in-process (see Health checks).
-   [ ] What fallback is acceptable when atomic activation is
    unavailable?

## References

-   017_application_update_and_rollback_strategy.md
-   018_automated_update_and_plugin_migrations.md
-   019_persistent_installation_storage.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Fail gracefully instead Project stakeholders
                          of checking disk space;
                          check health in two
                          in-process stages

  2026-12-19              Refuse to install older Project stakeholders
                          package versions

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
