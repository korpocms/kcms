# ADR 047: Default Permissions

-   **Number:** 047
-   **Status:** Proposed
-   **Date:** 2026-12-24
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [036_groups_and_object_access.md](./036_groups_and_object_access.md);
    [038_events_and_calendar_feeds.md](./038_events_and_calendar_feeds.md)

## Context

Permissions come from sources that add up (ADR 027): the
administrator flag, `alwaysGranted` permissions, the groups that
`PermissionSource` returns, and what `access_group_permission` grants
those groups. Statuses and positions are such groups (ADR 036).

Some permissions should be held by every logged-in user who has neither
left nor died, for example `events.internal.view` or seeing the photo
gallery. ADR 038 leaves open where this site setting lives. Marking such
permissions `alwaysGranted` is wrong, because that includes anonymous
visitors; ticking them on every status is tedious and fails for new
statuses.

PRD 012 asks for one list, "Standardrechte", that administrators tick
like the rights of a status.

## Decision Drivers

-   A real permission for everything; no "any session may see this".
-   Defaults end on the day a member leaves or dies, like status rights
    (PRD 005).
-   Reuse the existing grant table, editing panel, and API.
-   `Access` stays unaware of members (ADR 027).
-   Only administrators change what is granted.

## Considered Options

### Option 1: A built-in group of `Access`

`Access` defines the group `access.signed-in:all`, "Alle Angemeldeten".
Its permissions are stored in `access_group_permission` like those of a
status. `Access` adds the group to every principal of a logged-in user
unless `PermissionSource` withholds it.

**Advantages:**

-   No new table, catalog rule, or editing panel; the group path already
    filters to grantable, registered permissions.
-   The user administration lists the group like any other source.

**Disadvantages:**

-   `PermissionSource` needs one more question, whether a user's
    defaults are withheld.

### Option 2: A settings row with permission names

`Access` keeps a list of permission names in its settings and adds them
to every logged-in principal.

**Advantages:**

-   Simple to read.

**Disadvantages:**

-   Duplicates the grant rules of groups: grantable only, ignore removed
    names, admin-only excluded.
-   A second editing path for the same kind of data.

### Option 3: Defaults in the feature catalogs

A permission is marked `defaultGranted` in its feature's catalog.

**Advantages:**

-   No configuration.

**Disadvantages:**

-   Each Verbindung decides differently; a catalog is static and
    generated (ADR 029).

## Decision

Adopt option 1.

### The group

-   `Access` defines the group `access.signed-in:all` with the display
    name "Alle Angemeldeten" and the kind "Standardrechte".
-   When `Access` builds the principal of a logged-in user, it adds this
    group to the groups of all sources, unless
    `PermissionSource::withholdsDefaults(userRef)` answers true.
-   `app` implements `withholdsDefaults` with the facade of `Members`:
    true from the day the member linked to the account left or died
    (PRD 005). An account without a member is not withheld (open
    question in PRD 012).
-   Anonymous principals and blocked accounts never get the group
    (blocked users are anonymous, ADR 027).

### Grants

-   The group's permissions are rows of `access_group_permission` with
    the group reference `access.signed-in:all`, read and written through
    `v1/access.groupPermissions.get` and `.set`. Both need
    `access.groupPermissions.manage`, which is admin-only.
-   As for every group, only grantable permissions count: neither
    always granted nor admin-only, and still registered.
-   A new installation stores no rows; the Standardrechte start empty.

### Object grants

The group is not offered to object grants such as the Dateiablage
(ADR 036, ADR 040) for now. `GroupDirectory` does not list it.

### Frontend

`Access` shows the section "Standardrechte" on the page Konfiguration
with the existing group permission panel. It is visible to
administrators only.

## Rationale

The defaults are exactly what a group is: a set of users that holds a
set of permissions. Making them a group reuses the storage, the grant
rules, the panel, and the display in the user administration. Asking
`PermissionSource` whether to withhold the group keeps `Access` free of
member data, the way it already learns statuses and positions.

## Consequences

### Positive Consequences

-   Features can rely on a real permission for member content and leave
    the default to the Verbindung.
-   One place to see and change what every member may do.

### Negative Consequences / Trade-offs

-   Every principal build of a logged-in user asks one more question of
    `PermissionSource`; `app` answers it from the member it already
    loads for the status group.
-   Defaults cannot be narrower for some users; they add up like every
    source.

### Neutral Consequences

-   ADR 038's open question is answered: the setting lives in `Access`.

## Implementation Notes

-   Extend the `PermissionSource` port and its `app` implementation; no
    migration is needed.
-   The group reference is a constant of `Access`; renaming it would
    orphan its rows.

## Security Considerations

-   Only administrators change the defaults, so no group can grant
    itself rights.
-   Admin-only permissions are never granted by default.
-   A member who left or died loses the defaults on that day, on their
    next request.

## Open Questions

-   [ ] Do accounts without a member get the defaults (PRD 012)?

## References

-   [PRD 012: Standardrechte](../../product/012_default_permissions.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-24              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
