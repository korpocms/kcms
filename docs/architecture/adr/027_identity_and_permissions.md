# ADR 027: Identity and Permissions

-   **Number:** 027
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [026_source_layout.md](./026_source_layout.md);
    [029_spec_first_api.md](./029_spec_first_api.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [036_groups_and_object_access.md](./036_groups_and_object_access.md)

## Context

ADR 004 requires that every request is authorized on the server. Almost
every feature therefore needs to check whether the caller may perform an
action. The module rules make this hard to place:

-   Core modules hold technical capabilities, never business concepts
    (ADR 001). Users, members, membership statuses, and offices are
    business data of a student association.
-   Features never depend on another feature, so a feature cannot ask a
    users feature for permissions directly.

The product needs permissions that apply to all records of a kind, such
as editing any member. It also needs at least one rule about a single
record: a normal user may edit their own profile. No other record-level
rule is known today.

Plugins register their own permissions and check them through the plugin
context (ADR 011). The frontend receives the current user's permissions
for UI visibility only (ADR 012).

## Decision Drivers

-   Server-side authorization for every action, independent of the
    delivery path (JSON API, HTML, workflows).
-   No business concepts in core, no dependencies between features.
-   Permissions modeled as types, not free strings, so mistakes are type
    errors.
-   Little repeated code per feature.
-   An open set of permissions: features and plugins add their own.

## Considered Options

### Option 1: Core module for identity and permissions

A core module owns users, roles, login, and permission checks.

**Advantages:**

-   Every feature uses it directly.

**Disadvantages:**

-   Puts business concepts and the association-specific role model into
    core, against ADR 001.

### Option 2: Feature for identity, an interface per feature

A feature owns users, roles, and checks. Every other feature declares
its own access interface, which `app` implements with that feature's
facade.

**Advantages:**

-   Follows the module rules without exceptions.

**Disadvantages:**

-   Every feature repeats the same interface and `app` adapter.

### Option 3: Technical check in core, users and roles in a feature

A cross-cutting core module knows who is calling and which permissions
the caller holds, without knowing users or roles. A feature owns users,
roles, login, and their administration. `app` connects the two per
request.

**Advantages:**

-   Core stays technical; the role model stays a business concern.
-   Every feature checks permissions the same way without extra
    adapters.

**Disadvantages:**

-   `app` must resolve the caller before any feature code runs.

## Decision

Adopt option 3.

### Core module `Security`

`Security` is a cross-cutting PHP core module. It provides:

-   **`Permission`:** an interface with a single method returning the
    permission's stable name.
-   **`Principal`:** the caller, with a user reference, the set of
    granted permission names, and the groups it belongs to (ADR 036). An
    anonymous principal holds no user, no groups, and only the
    permissions that are always granted.
-   **A check** that takes a `Permission` and fails with a defined
    authorization error if the principal lacks it. It never accepts a bare
    string. `Http` maps the error to `403`.
    *(Proposed overnight, pending review:)* for an anonymous principal
    `Http` answers `401` instead, because a session might grant the
    permission (ADR 032). `Security` is created per request; `app`
    sets the principal once, and a second attempt fails.

`Security` knows nothing about users, members, what a group stands for,
or the permissions that exist. It uses `Logging` to record denied checks.

### Permissions as enums

Each feature defines its permissions as one backed enum in its
`Domain/PublicApi` unit, implementing `Permission`:

```php
enum MembersPermission: string implements Permission
{
    case Edit = 'members.edit';
    case EditOwnProfile = 'members.profile.edit-own';

    public function permissionName(): string
    {
        return $this->value;
    }
}
```

-   The enum lists all permissions of its feature. PHPStan checks that a
    `match` over it covers every case.
-   The enum is generated from the feature's permission catalog
    `Domain/permissions.yaml` (ADR 029), never written by hand. The
    catalog is the single source for permission names in both runtimes.
    It lives in the domain because the domain enforces permissions; the
    OpenAPI spec describes only HTTP and does not contain them:

```yaml
# Features/Members/Domain/permissions.yaml
Edit:
  name: members.edit
  label: Mitglieder bearbeiten
  description: Die Daten jedes Mitglieds ändern.
  implies: [EditOwnProfile] # holding Edit includes EditOwnProfile
EditOwnProfile:
  name: members.profile.edit-own
  label: Eigenes Profil bearbeiten
  description: Die eigenen Daten ändern.
SubmitApplication:
  name: members.applications.submit
  label: Mitgliedschaft beantragen
  description: Einen Aufnahmeantrag stellen.
  alwaysGranted: true       # held by every principal
Delete:
  name: members.delete
  label: Mitglieder löschen
  description: Mitglieder endgültig löschen.
  adminOnly: true           # held by administrators only
```

-   Every permission has a `label` and a `description` in the user's
    language, which the generated enum returns through `label()` and
    `description()`. Plugins declare both through the plugin contract.
-   A permission marked `adminOnly` is held by administrators only. No
    group can be granted it and no workflow can lend it (see below).
    Permissions that control accounts, the installation, or who holds
    which permission are marked, for example `access.users.administer` and
    `access.groupPermissions.manage`. Plugin permissions are never
    admin-only.
-   `implies` lists cases of the same catalog that holding the
    permission includes, typically viewing for managing. The generated
    enum returns them, followed transitively, through `implies()`. The
    principal holds what its granted permissions imply, and delegation
    lends it too. A permission cannot imply itself or an `adminOnly`
    one unless it is `adminOnly` as well. Plugin permissions imply
    nothing.
-   A catalog names only its own feature's permissions. No permission
    includes or requires one of another feature; where a use case spans
    features, `app` lends the steps their permissions (see Delegation in
    workflows).
-   The backing value is the stable name, in the form
    `<feature>.<action>`. It is stored in the database and sent to the
    frontend. Renaming a case changes nothing; changing a value requires
    a migration of the stored grants.
-   Plugin permissions use the plugin identifier as prefix,
    `<plugin-id>.<action>`, so they cannot collide with first-party
    names. Plugins declare them through the plugin contract; `app`
    adapts them to `Permission`.

There is no global enum. Core cannot list feature permissions, and the
set is open to plugins.

### Feature `Access` and permission sources

The `Access` feature owns accounts, login, sessions, and their
administration UI. There are no roles. A principal's permissions come
from these sources, and they add up:

-   **Administrator:** an account whose `admin_at` is set holds every
    registered permission, including those of plugins installed later.
-   **Always granted:** a permission marked `alwaysGranted` in its
    feature's catalog, or by a plugin through the plugin contract, is
    held by every principal, anonymous or not. A member therefore never
    has fewer rights than a visitor. Only actions meant for everyone,
    such as submitting an application, are marked.
-   **Further sources:** `Access` declares the extension port
    `PermissionSource`. It returns the permission names and the groups
    (ADR 036) of a user, each group with its display name. The user
    administration shows every account's groups and the permissions it
    holds from all sources, each list ordered by name. `app` implements
    it with the facades of the features that grant permissions, for
    example through a member's status or the offices the member holds in
    the current semester.
    `Access` knows none of these features.
-   **Default permissions:** `Access` adds its own group
    `access.signed-in:all` to every logged-in user who has neither left
    nor died; administrators tick its permissions like those of a
    status (ADR 047).
-   **Groups:** `Access` stores which permissions a group grants its
    members, as pairs of group reference and permission name in the
    table `access_group_permission`. When it builds a principal, it adds
    the permissions of every group the sources return. Only grantable
    permissions count: those neither always granted nor admin-only and
    still registered. A status or a position thereby grants permissions
    without its feature knowing permissions, and the holders change with
    the data: whoever holds the position in the current semester holds
    its permissions.

No source withdraws a permission. Blocking an account is the only way to
take a user's permissions away: a blocked user is anonymous.

`App/Composition` collects the cases of every feature's permission enum
and the adapted plugin permissions and passes them as a list of
`Permission` to `Access`, which derives the catalog of grantable
permissions from it. Stored names that no longer exist, for example
from a removed plugin, are ignored when building a principal and left
out of a group's permissions.

Only administrators change what a group grants: the operations
`v1/access.groupPermissions.get` and `.set` need
`access.groupPermissions.manage`, which is admin-only, so no group can
grant itself the right to grant. The features that define groups show
a group's permissions in the details of the group on their own pages,
such as positions and statuses, but the section and its editing panel
belong to `Access`; `app` places them into those pages, so the
features stay unaware of permissions.

### Delegation in workflows

A use case that one permission authorizes can consist of steps in other
features, each checked by its own facade. Accepting a registration
request, for example, creates an account in `Access` and creates or
links a member in `Members`. Holding the permission of the use case
must suffice, without granting the steps' permissions permanently and
without coupling the catalogs.

`Security::delegate(requires, grants, call)` lends the current
principal further permissions for one call:

```php
// App/Workflows/AccessRegistrationAccountCreator
return $this->security->delegate(
    RegistrationPermission::Manage,
    [AccessPermission::ManageUsers],
    fn (): string => $this->access->createUser($email, $displayName),
);
```

-   It first requires the `requires` permission, so nothing is lent to a
    caller who may not perform the use case.
-   It refuses admin-only permissions.
-   The lent permissions exist only while the call runs and end when it
    returns or throws. They never appear in the session or the user
    administration. Delegations nest.
-   Each delegation is logged with the required and the lent
    permissions and the user reference.
-   The target facades check their permissions as always. A step that
    needs a permission the workflow does not lend fails, and the use
    case fails with it; nothing is granted implicitly.
-   Only workflows in `App/Workflows` delegate (ARCH-29): only `app`
    knows several features and can judge which steps belong to a use
    case.
-   Inside a delegation, workflows only write to the database within the
    use case's transaction, so a failing step rolls back the steps
    before it across features. Effects outside the database, such as
    mail, follow after the commit.
-   An integration test runs every delegating use case with a principal
    that holds only the `requires` permission.

### Request flow

For every request, `App/Composition` asks `Access` to resolve the
session into a `Principal` and hands it to `Security` before any feature
code runs. Features never see sessions or users, only the principal.

### Where checks happen

-   Every facade method that reads protected data or changes data checks
    its permission in the facade. The check then applies to the JSON API,
    HTML pages, and workflows alike.
-   A rule about a single record is a comparison in the facade, followed
    by a check of a plain permission. Editing one's own profile is its
    own permission, granted through the membership statuses that should
    hold it, so administrators can withdraw it:

```php
$isOwn = $principal->userReference()->equals($this->ownerOf($id));
$denied = $this->security->require(
    $isOwn ? MembersPermission::EditOwnProfile : MembersPermission::Edit
);
if (null !== $denied) {
    return new EditMemberDenied($denied->principalIsAnonymous);
}
```

-   `require()` returns a failure instead of throwing (ADR 037). The
    facade turns it into a failure of its own method, which the
    controller answers with 401 for an anonymous principal and 403
    otherwise.

-   A feature that relates records to users stores the user reference as
    an opaque value. It does not depend on `Access`.
-   If many record-level rules appear later, a policy mechanism in
    `Security` can be proposed in a new ADR.

### Frontend

The API delivers the current user's permission names. They control UI
visibility only and are never access control. Each frontend feature
receives its permissions as a const object with a union type derived from
it, generated from the same catalog as the PHP enum (ADR 029):

```ts
export const MembersPermission = {
  Edit: "members.edit",
  EditOwnProfile: "members.profile.edit-own",
} as const;
export type MembersPermission =
  (typeof MembersPermission)[keyof typeof MembersPermission];
```

Plugin permissions cannot be known when the frontend is built. They are
typed as an opaque value that first-party code cannot construct from a
string literal:

```ts
type FirstPartyPermission = MembersPermission | WebsitePermission;
type PluginPermission = string & { readonly __brand: "PluginPermission" };
type Permission = FirstPartyPermission | PluginPermission;
```

-   First-party code checks only first-party permissions, so a typo is a
    type error.
-   The core uses plugin permissions only generically: a plugin declares
    the permission its routes and navigation entries require when it
    registers them (ADR 012), and the core checks whether the user holds
    it without interpreting the name.
-   The `Access` administration UI receives the permission catalog as
    data from the API: name, label, description, and source feature or
    plugin. It needs no type per permission.
-   `app` parses the user's permissions from the API once. Unknown names
    are kept as opaque plugin permissions rather than rejected.
-   A plugin may type its own permission names in its own code.

## Rationale

Option 3 keeps the line ADR 001 draws: "who is calling and what may they
do" is a technical capability like HTTP handling, while users and roles
are business data. Unlike option 2, features need no adapter per
feature.

Checking in the facade covers every delivery path at once and keeps
authorization out of presentation code, where it could be skipped.

Enums give each feature an exhaustive, typed list of its permissions.
The core interface keeps that typing without making core depend on
features.

## Consequences

### Positive Consequences

-   One way to check permissions in every feature and in plugins.
-   Misspelled or unknown permissions are type errors in PHP and
    TypeScript.
-   Each feature's permissions are visible in one place.

### Negative Consequences / Trade-offs

-   Permission names exist twice, in PHP and TypeScript, until they are
    generated or compared by a test.
-   Changing a backing value requires a data migration.
-   Static analysis proves only that every public facade method checks
    some permission or is marked `#[Unprotected]`. That it checks the
    right permission, and that an unprotected method is really public,
    remain review rules.
-   That a workflow lends only permissions of steps that belong to its
    use case is a review rule as well; ARCH-29 keeps all delegations in
    `App/Workflows`, where they can be reviewed together.
-   A use case that gains a step in another feature fails until its
    workflow lends that step's permission.

### Neutral Consequences

-   `Access` is a feature like any other and follows the same layout and
    allow-list.

## Implementation Notes

-   Add `Security` to `dependencies.json` as a cross-cutting PHP core
    module that uses `Logging`.
-   The architecture rule `FacadeMethodsCheckPermissions` (ARCH-17)
    requires every public facade method to call `Security::require()` in
    its own body or to carry the `#[Unprotected]` attribute of
    `Core/Security/PublicApi`.
-   Each feature tests its facade with a principal lacking the permission
    and expects the authorization error, for every protected method.
-   The architecture rule `OnlyWorkflowsDelegatePermissions` (ARCH-29)
    reports every call of `Security::delegate()` outside `App/Workflows`.
-   The migration `Version20261223100000` creates
    `access_group_permission`.
-   The session mechanism and login flow are part of the `Access`
    feature and need their own design.

## Security Considerations

-   Authorization is enforced in PHP facades for every delivery path; UI
    visibility is never a substitute (ADR 004).
-   A principal is resolved once per request by `app`; features cannot
    construct or alter it.
-   Denied checks are logged without personal data beyond the user
    reference.
-   Plugin permission names are prefixed with the plugin identifier, so a
    plugin cannot declare or shadow first-party permissions.
-   Stale permission names grant nothing.
-   Groups never grant admin-only permissions, and only administrators
    change what a group grants.
-   Delegated permissions are lent only after the use case's own check,
    never admin-only, only for one call, and logged.

## Open Questions

-   [x] Are the TypeScript permission names generated from PHP, or
    compared by a contract test? Neither: both runtimes are generated
    from the feature's permission catalog (ADR 029).
-   [x] Which session and login mechanism does `Access` use? Database
    sessions with an HttpOnly cookie (ADR 030).
-   [x] Which permissions do anonymous visitors hold by default? Those
    marked `alwaysGranted`; there is no Visitor role any more.

## References

-   [dependencies.json](../dependencies.json)
-   [architecture-enforcement.md](../architecture-enforcement.md)
-   [PHP enumerations](https://www.php.net/manual/en/language.enumerations.php)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Call the pages feature  Project stakeholders
                          Website (ADR 023)
  2026-12-24              Add default permissions Project stakeholders
                          as a group of Access
                          (ADR 047)
  2026-12-22              Separate managing       Project stakeholders
                          accounts from
                          administering them
  2026-12-22              Let a permission imply  Project stakeholders
                          others of its catalog
  2026-12-22              Return the failed       Project stakeholders
                          permission check as a
                          failure (ADR 037)
  2026-12-22              Let groups grant        Project stakeholders
                          permissions, stored in
                          Access; add labels and
                          adminOnly to the
                          catalog; add
                          delegation in
                          workflows (ARCH-29)
  2026-12-22              Show each account's     Project stakeholders
                          groups and permissions
                          in the user
                          administration
  2026-12-22              Replace roles with      Project stakeholders
                          permission sources:
                          administrator flag,
                          always-granted
                          permissions, and the
                          PermissionSource port;
                          add groups to the
                          principal (ADR 036)
  2026-12-21              Generate permissions    Project stakeholders
                          from a catalog in the
                          feature domain instead
                          of the OpenAPI spec
  2026-12-21              Answer failed checks of Project stakeholders
                          anonymous principals
                          with 401 (proposed
                          overnight, pending
                          review)
  2026-12-20              Check facade permission Project stakeholders
                          calls statically
  2026-12-20              Refer to the Visitor    Project stakeholders
                          role in ADR 030
  2026-12-20              Refer to ADR 030 for    Project stakeholders
                          sessions and login
  2026-12-20              Generate permissions    Project stakeholders
                          from the OpenAPI spec;
                          type plugin permissions
                          as opaque names
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
