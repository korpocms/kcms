# ADR 017: Application Update and Rollback Strategy

-   **Number:** 017
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [014_package_management_architecture.md](./014_package_management_architecture.md);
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

**Advantages:** - M - i - n - i - m - i - z - e - s -\
- d - o - w - n - t - i - m - e -\
- a - n - d -\
- s - u - p - p - o - r - t - s -\
- r - o - l - l - b - a - c - k -\
- w - h - e - n -\
- f - i - l - e - s - y - s - t - e - m -\
- l - a - y - o - u - t -\
- p - e - r - m - i - t - s - .

**Disadvantages:** - S - y - m - l - i - n - k -\
- o - r -\
- a - t - o - m - i - c -\
- r - e - n - a - m - e -\
- s - u - p - p - o - r - t -\
- m - a - y -\
- n - o - t -\
- b - e -\
- a - v - a - i - l - a - b - l - e -\
- o - n -\
- a - l - l -\
- h - o - s - t - i - n - g - .

### Option 2: In-place file replacement

Overwrite the current application files after downloading the archive.

**Advantages:** - S - i - m - p - l - e -\
- a - n - d -\
- c - o - m - p - a - t - i - b - l - e -\
- w - i - t - h -\
- m - a - n - y -\
- h - o - s - t - i - n - g -\
- l - a - y - o - u - t - s - .

**Disadvantages:** - I - n - t - e - r - r - u - p - t - i - o - n -\
- c - a - n -\
- l - e - a - v - e -\
- a -\
- m - i - x - e - d -\
- o - r -\
- b - r - o - k - e - n -\
- r - e - l - e - a - s - e - ; -\
- r - o - l - l - b - a - c - k -\
- i - s -\
- h - a - r - d - e - r - .

### Option 3: Manual administrator deployment

Require the operator to upload and replace files.

**Advantages:** - A - v - o - i - d - s -\
- i - m - p - l - e - m - e - n - t - i - n - g -\
- a -\
- s - e - l - f - - - u - p - d - a - t - e - r - .

**Disadvantages:** - D - o - e - s -\
- n - o - t -\
- m - e - e - t -\
- t - h - e -\
- d - e - s - i - r - e - d -\
- W - o - r - d - P - r - e - s - s - - - l - i - k - e -\
- u - p - d - a - t - e -\
- e - x - p - e - r - i - e - n - c - e - .

## Decision

Use staged updates wherever hosting capabilities permit: download and
verify the package, extract to a staging location, validate contents,
run required pre-activation checks, and activate only after staging
succeeds. The design must also define a safe fallback for hosts without
symlink or atomic directory-switch support. Persistent storage and
installation configuration are never part of replaceable release
contents.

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

-   [ ] What minimum writable disk space is required for updates?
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
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
