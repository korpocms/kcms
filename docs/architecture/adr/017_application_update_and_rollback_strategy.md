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
-   [ ] What health checks can run reliably on shared hosting?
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
                          of checking disk space

  2026-12-19              Refuse to install older Project stakeholders
                          package versions

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
