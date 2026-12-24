# ADR 036: Groups and Access to Objects

-   **Number:** 036
-   **Status:** Proposed
-   **Date:** 2026-12-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md)

## Context

ADR 027 grants permissions that apply to all records of a kind, such as
creating calendar events. The product also needs access to single
objects that is granted to a set of people rather than to one user:

-   An office, such as the Senior of the current semester, may write to
    some folders of the file storage.
-   A membership status, such as Alter Herr, may read some folders or see
    some calendar events.

The feature that defines these sets of people is not the feature that
owns the objects. Features never depend on each other (ADR 001), so the
file storage cannot read offices, and the feature with offices cannot
read folders. Yet a user editing an office wants to give it access to a
folder, and a user editing a folder wants to pick the offices and
statuses that may use it.

## Decision Drivers

-   No dependencies between features; no business concepts in core.
-   One way to grant access to objects, for every feature and plugin.
-   Access checks without a request to another feature.
-   No access left behind when the set of people disappears.

## Considered Options

### Option 1: The defining feature stores the grants

The feature with offices and statuses stores "office X may write folder
Y" as permission names with an object reference.

**Advantages:**

-   All grants of an office are in one place.

**Disadvantages:**

-   The feature stores references to objects it cannot see; deleted
    folders leave grants behind that only `app` can clean up.
-   Every check of the file storage becomes a permission name per
    object, which the principal would have to carry for every folder.

### Option 2: Core knows offices and statuses

Core `Security` knows statuses, offices, and semesters and computes
which ones a user holds.

**Advantages:**

-   Explicit and typed for every feature.

**Disadvantages:**

-   Puts the association's business model into core, against ADR 001.
-   Plugins cannot define sets of people of their own.

### Option 3: Opaque groups in the principal, grants with the object

A feature that defines sets of people exposes them as groups with a
stable reference. The principal carries the groups the user belongs to.
The feature that owns an object stores which groups may access it.

**Advantages:**

-   Core stays technical; the meaning of a group stays with its feature.
-   Checks are a comparison with the principal, without another feature.
-   Plugins can define groups and grant access to their own objects.

**Disadvantages:**

-   Grants reference groups without a foreign key.

## Decision

Adopt option 3.

### Groups in core `Security`

-   **`Group`:** an interface with one method returning the group's
    stable reference, in the form `<feature>.<kind>:<id>`, for example
    `semesters.position:7f3a…`. The prefix keeps references of different
    features and plugins apart.
-   **`Principal`** carries the groups of the user besides the
    permission names. An anonymous principal has none; an administrator
    has the groups of its sources as well.
-   The features that define groups compute them for a user through the
    `PermissionSource` port of `Access` (ADR 027), when the principal is
    built for a request. A group therefore applies, for example, only
    while the office is held in the current semester, widened by the
    handover period around the turn of the semester (PRD 005).

### Grants live with the object

-   The feature that owns an object stores its grants as rows of the
    object, the group reference, and the feature's own access level,
    such as `files_grant(directory_id, group_ref, level)`.
-   It checks access by comparing the principal's groups with the
    grants. Who may change grants is decided by that feature: an
    ordinary permission, or a rule on the object itself. In the
    Dateiablage, those who may write a directory's parent change its
    grants (ADR 040).
-   For now only positions and statuses are offered for grants; the
    own-member group below is not grantable until a feature needs it.
-   The feature defining the group never sees the grants.

### Finding groups: `GroupDirectory`

Core `Security` defines `GroupDirectory`, which `app` implements once
with every feature and plugin that defines groups:

-   `search(query)` lists matching groups with a display name and kind,
    for pickers.
-   `describe(groupRefs)` returns the display names of known groups.
    A feature rejects a grant for a reference it does not describe, and
    shows grants whose group is gone as stale.

A feature that grants access offers its own API operation for the
picker, which passes the query to `GroupDirectory`. Its frontend never
calls another feature's API.

### Listing and removing grants: `GroupGrants`

Core `Security` defines `GroupGrants`, which every feature that stores
grants implements in its `PublicApi`, and `app` collects:

-   `grantsOf(group)` lists what the feature grants the group, for
    display, for example on the page of an office.
-   `revokeAll(group)` removes every grant to the group. When a feature
    deletes a group, an `app` workflow calls it on every implementation.
-   Positions are never deleted, only archived (PRD 005), and keep their
    grants. Statuses can be deleted: the feature that owns members
    declares the extension port `StatusDeletionListener` and calls it
    inside the deletion's transaction. Unlike `MemberDeletionListener`
    below, a failing listener rolls the transaction back and the
    status is not deleted, so no grant outlives its group. The `app`
    listener calls `revokeAll` on the deleted status's
    group, lending the granting feature's manage permission under
    `members.all.manage`.

### Locked groups: `GroupLock`

`Access` defines the `GroupLock` extension, which `app` implements with
the facade of a feature whose groups can be locked, such as
`ArchivedPositionLock` for archived positions (PRD 005). Before `Access`
replaces the permissions a group grants, it asks every lock and refuses
the change of a locked group with its own business error. The permissions
the group already grants stay in effect. The defining feature answers
without checking the caller's permissions, because `Access` has checked
its own.

### The own member as a group

A feature that keeps data about a member often lets the member edit it
while others may only read it. It needs to know whether a member is the
caller, without asking the feature that owns members.

-   The feature that owns members adds the group `members.member:<id>`
    of the member linked to the caller's account to the principal, if
    there is one.
-   Another feature checks ownership with `belongsTo()` on that group
    and decides the rest with its own permissions, for example:
    the owner edits with an edit-own permission, others read with a view
    permission, and a manage permission edits every member.
-   A feature names these permissions `<feature>.own.view` and
    `<feature>.own.manage`, so statuses can allow one section of the
    own profile and not another. The permission for every member implies
    the own one (ADR 027), for example `kartellverband.all.manage`
    implies `kartellverband.own.manage`.
-   **Scope in the name:** whenever an action has an own variant, both
    variants name their scope, `<feature>.all.<action>` and
    `<feature>.own.<action>`, so no name means "all" silently. An action
    without an own variant keeps the plain `<feature>.<action>`, such as
    `members.view` or `events.manage`. The action is always the last
    segment, as in every permission name. The same holds for data owned
    by the caller in other ways, such as photos they uploaded.

### Profile sections

The profile page of a member combines data of several features. Each
feature renders and checks its own part:

-   The feature that owns members renders the page frame: the member's
    name and status, and the places for sections. It never looks into a
    section.
-   A feature that adds a section offers its own API operations, such
    as `<feature>.profile.get` and `<feature>.profile.save`, and its own
    frontend entry component. The get operation tells whether the caller
    may see the section and whether it may edit it; the save operation
    checks again.
-   `app/presentation` composes the page: it passes the sections, in the
    order it chooses, to the members feature's entry screen (ARCH-05).
    Plugins contribute sections through their frontend contributions
    (ADR 012).
-   A design-system organism for profile sections shows values as text,
    lists links, and offers an edit button. The button opens the
    section's own popup, built on the design-system edit dialog. Unlike
    the generic member fields of the management area, each section owns
    its popup, so sections can grow apart.
-   The caller's own profile is the same page with the member linked to
    the account.

The page has no editing state of its own. A section that its API marked
as editable always shows its edit button, which opens its popup; saving
changes only that section. Sections load on their own, so the frame
does not know what each one allows.

### Member fields in the management area

The management area edits a member as a data record, in one place,
rather than as a profile. Here features do not render anything; they
describe their fields:

-   The feature that owns members declares the extension port
    `MemberFieldProvider`. `app` implements it with the facade of each
    feature that keeps data about members. A provider returns a group
    title and its fields with key, label, type (`text`, `number`,
    `date`, `email`, `url`, or `choice`), limits, hint, and value, and
    saves changed values, with an error per field if they are refused.
-   The feature that owns members renders all groups with a generic
    editor and passes saves to the provider. The providing feature keeps
    storage and validation and checks its own permission again.
-   Whoever may view or manage members may view or manage their fields.
    The `app` provider lends the feature's view permission under
    `members.view` and its manage permission under `members.all.manage`
    (ADR 027, Delegation in workflows). A feature's own permissions
    still let a group, such as a KV-Wart position, edit just that
    data.
-   `required` applies only within the providing feature's own data. A
    rule that every member of a status must fill a field belongs to the
    association, not to the feature, and is not part of the descriptor.
-   The feature that owns members also declares the extension port
    `MemberDeletionListener`. After a member is deleted, the `app`
    listeners delete what other features keep about the member, lending
    each feature's manage permission under `members.all.manage`. A failing
    listener is logged; the member stays deleted.

## Rationale

Option 3 keeps the line of ADR 027: core knows who is calling and what
they belong to, never what it means. Features stay independent: the one
that defines groups knows nothing of folders, and the one that owns
folders knows nothing of offices. Because the grant lives with its
object, deleting the object deletes its grants by foreign key, and
deleting a group removes the rest through `revokeAll`.

## Consequences

### Positive Consequences

-   Every feature and plugin grants access to objects the same way.
-   Access checks need no request to another feature.
-   New kinds of groups, for example from a plugin, need no change to
    the features that grant access.

### Negative Consequences / Trade-offs

-   A grant references its group without a foreign key; consistency
    relies on `revokeAll` and on ignoring unknown groups.
-   Building the principal reads the groups for every request.

### Neutral Consequences

-   Pages that combine both sides, such as folder access on the page of
    an office or the sections of a profile, are composed in the frontend
    through extension slots (ADR 012).
-   Each profile section loads its own data, so a profile with several
    sections sends several requests.

## Implementation Notes

-   `Group`, `GroupDirectory`, and `GroupGrants` live in
    `Core/Security/PublicApi`.
-   The `app` adapters that implement `GroupDirectory` and call
    `revokeAll` live in `App/Workflows` (ADR 026).
-   Group reference columns use the length of a user reference.
-   `GroupDirectory::search(query, limit)` matches names
    case-insensitively and leaves archived groups out;
    `describe(refs)` includes archived groups and leaves unknown
    references out. Each result is a `DirectoryGroup` with reference,
    name, a display label for the kind (such as "Funktion" or
    "Status"), and whether it is archived.
-   `GroupGrants::grantsOf` returns `GrantedObject`s with the owning
    feature, the object's identifier, a label such as a directory's
    path, and the feature's own level name.
-   Each method has its own failure enum (`SearchGroupsFailure`,
    `DescribeGroupsFailure`, `GrantsOfFailure`, `RevokeAllFailure`),
    as ARCH-37 requires.
-   Reading the directory needs only a logged-in caller, not a
    permission of the features that define the groups: people who
    edit or read a directory's grants are often writers through
    grants alone. It exposes only names of positions and statuses,
    which every logged-in user already sees.
-   The adapter is `App/Workflows/SemestersMembersGroupDirectory`.

## Security Considerations

-   Groups are computed on the server for every request; the frontend
    receives them for display only.
-   An unknown group reference grants nothing.
-   A plugin's groups use its plugin identifier as prefix, so it cannot
    impersonate first-party groups.

## Open Questions

-   [ ] Do plugins define groups through the plugin contract, and in
    which version?
-   [ ] Do profile sections need a common schema rendered by the members
    feature, for example for public pages? Not for now: each feature
    renders its own section; only the management area uses field
    descriptors.
-   [ ] Should sections report to the frame that they are editable, so
    the edit switch also appears for holders of a single section's
    manage permission?

## References

-   [027_identity_and_permissions.md](./027_identity_and_permissions.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-24              Name the scope of       Project stakeholders
                          every permission with
                          an own variant:
                          `.all.` and `.own.`
  2026-12-22              Record the signatures   Project stakeholders
                          of `GroupDirectory` and
                          `GroupGrants`; a failing
                          status deletion
                          listener refuses the
                          deletion
  2026-12-22              Let a feature guard     Project stakeholders
                          grants with a rule on
                          the object, such as
                          write access on a
                          directory's parent;
                          revoke the grants of a
                          deleted status through
                          a deletion listener;
                          offer only positions
                          and statuses for grants
  2026-12-22              Delete the data of      Project stakeholders
                          other features about a
                          deleted member through
                          a deletion listener
  2026-12-22              Add `GroupLock`, which  Project stakeholders
                          keeps the permissions
                          of archived positions
                          unchanged
  2026-12-22              Drop the page-wide      Project stakeholders
                          editing state; each
                          section shows its own
                          edit button and popup
  2026-12-22              Name own-member         Project stakeholders
                          permissions; let member
                          permissions cover the
                          member fields of other
                          features
  2026-12-22              Add viewing and editing Project stakeholders
                          states to the profile
                          page; describe member
                          fields for the
                          management area
  2026-12-22              Add the own-member      Project stakeholders
                          group; let features
                          render their own
                          profile sections
  2026-12-22              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
