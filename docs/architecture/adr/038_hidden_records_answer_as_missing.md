# ADR 038: Hidden Records Answer as Missing

-   **Number:** 038
-   **Status:** Proposed
-   **Date:** 2026-12-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [036_groups_and_object_access.md](./036_groups_and_object_access.md)

## Context

Permissions (ADR 027) decide whether a caller may use an operation at
all, such as listing members. Some records are visible only to some of
the callers who may use the operation: every logged-in user may open a
person's profile, but the profile of someone who left or died needs the
permission to view members (PRD 005), and internal events are visible
only to members (ADR 037).

ADR 032 answers a missing permission with `403`. Applied to a single
record, a `403` tells the caller that the record exists: that a person
is in the association, or that an internal event takes place on a day.
ADR 021 already answers hidden content on the public website like
missing content. The app and its API had no such rule, so each feature
would decide on its own.

## Decision Drivers

-   Nobody learns from an answer that a record they may not see exists.
-   One rule for the website, the app, and the API.
-   Members who follow a link while logged out can still reach the
    record after logging in.
-   The API keeps the status codes of ADR 032.
-   Older members understand the pages without knowing about
    permissions.

## Considered Options

### Option 1: Answer `403` for a hidden record

The record is refused with the same `403` as a missing permission.

**Advantages:**

-   No new rule; ADR 032 already covers it.

**Disadvantages:**

-   Reveals that the record exists.
-   Differs from the website (ADR 021).

### Option 2: Answer HTTP `404` for a hidden record

The API answers a hidden record, and a missing one, with status `404`.

**Advantages:**

-   Close to what the website answers.

**Disadvantages:**

-   ADR 032 reserves `404` for an operation that does not exist; a
    missing record is a business error (`422`) there, and clients
    would have to tell the two `404`s apart.

### Option 3: Answer a hidden record exactly like a missing one

The feature reports a hidden record with the same business error as a
record that does not exist, such as `UnknownMember`.

**Advantages:**

-   Hidden and missing records cannot be told apart.
-   Fits ADR 032 unchanged: a missing record is already a `422` with
    the feature's code.
-   Clients handle one case, which they handle already.

**Disadvantages:**

-   A member who lacks a permission is not told so; they see "not
    found".

## Decision

Option 3. A record the caller may not see answers exactly as if it did
not exist.

### Two kinds of refusal

-   **The operation is not allowed:** the caller lacks the permission
    for the operation, whatever the record. This stays `401` or `403`
    (ADR 032).
-   **The record is hidden:** the caller may use the operation, but not
    on this record. The feature answers as for a missing record: the
    same business error code, the same message, and no other difference
    in the response.

### In the backend

-   The facade decides whether the caller may see the record and, if
    not, fails with the feature's "unknown" failure, never with
    `AuthorizationFailed`.
-   Lists leave hidden records out, without a note, a placeholder, or a
    count that includes them.
-   Changing a hidden record fails the same way as changing a missing
    one.
-   Fields that describe the caller's rights on a record, such as
    `canManageStatusChanges` (ADR 027), are only sent for records the
    caller may see.

### In the app

A page for a single record, such as a profile, shows the not-found page
when the record is missing or hidden:

-   **Logged in:** "Seite nicht gefunden", with a button back to the
    list the record belongs to, if any.
-   **Not logged in:** "Seite nicht gefunden" with the note that the
    page may be visible only to members, and a button "Anmelden" that
    leads to `/app/login?next=<path>` and returns to the address after
    the login (ADR 030). The app does not ask the server first; it shows
    this page for the record's address as soon as there is no session.

The login follows `next` only for addresses of the app, never another
site. Other app pages that need a session keep redirecting to the login,
also with `next`.

A section of a page, such as a feature's section on a profile, that the
caller may not see is left out rather than shown as failed.

### On the website

ADR 021 stays as it is; this ADR applies its rule to the app and the
API.

### Not covered

-   Operations without a single record, such as listing members, keep
    answering `401` and `403` for a missing permission.
-   Administrators see every record; the rule only affects callers whose
    access depends on the record.

## Rationale

Option 3 is the only one that hides existence completely while keeping
ADR 032's status codes: a missing record is already a business error,
so a hidden record becomes one more way of being missing. The website
(ADR 021) and the app look the same to members, and the note on the
logged-out page covers members who follow a link while logged out.
Telling a member "you lack a permission" was rejected: it reveals the
record, and older members cannot act on it anyway.

## Consequences

### Positive Consequences

-   No answer reveals a person, an event, or another record that the
    caller may not see.
-   Clients need no new error handling.
-   The website and the app behave alike.

### Negative Consequences / Trade-offs

-   A member who should see a record but lacks a permission by mistake
    sees "not found" and must ask the Verwaltung.
-   Every facade that guards single records must check visibility itself
    and use its "unknown" failure; `Security::require()` is not enough.

### Neutral Consequences

-   Denied record access is not logged as a denied permission check,
    because it is not one.

## Implementation Notes

-   The first case is the profile frame: `MembersFacade::profile()`
    reports a member who left or died as `UnknownMember` to callers
    without `members.view` (PRD 005).
-   Frontend gateways map the feature's "unknown" code to a not-found
    outcome, and views show it with the shared not-found texts.
-   The app shell answers record addresses without a session with the
    logged-out not-found page instead of redirecting to the login.
-   Integration tests assert the "unknown" failure for hidden records,
    not `AuthorizationFailed`.
-   The rule is checked in review; no architecture rule enforces it.

## Security Considerations

The rule protects the existence of records, such as people and internal
events, from callers who may not see them. Responses must not differ
otherwise either: no extra fields, no different message. Response times
may still differ slightly between a hidden and a missing record; this
is accepted, as it needs many requests and reveals no content. `next`
is accepted only for addresses of the app, so the login cannot be used
to send users to another site.

## Open Questions

-   [ ] Should a feature section that the caller may not see be left
    out by the page, or should each feature return "nothing to show"
    instead of `403`?
-   [ ] Do plugins (ADR 011) have to follow the rule through their
    contract, and how is it checked?

## References

-   ADR 021, section "Missing and restricted content"
-   PRD 005, "Leaving and death are days, not statuses"

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-22              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
