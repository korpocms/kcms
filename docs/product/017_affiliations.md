# Weitere Mitgliedschaften

## Problem to Solve

Many members of a Verbindung belong to other associations as well: a
Verbindung at another university they moved to, one that awarded them
its Band, or the Ortszirkel of the town they live in. There they went
through steps of their own, such as a Rezeption, a Burschung, or a
Charge.

This is remembered by the member and a few friends. The profile says
nothing about it, and nobody can tell which members a visit to another
Verbindung would interest, or who could make the contact.

## Success

Not yet agreed.

## Proposed Solution

A member's profile gets a section "Weitere Mitgliedschaften" with the
memberships in other associations. Each names an organization of the
register "Korporationen" (PRD 015) and lists what happened there as
dated "Stationen". The page of an organization lists the own members who
belong to it. Members may keep their own memberships, or whoever manages
them does; four permissions decide.

## Solution Details

### A membership names an organization of the register

A membership belongs to one member and one organization. The
organization is picked from the register; free text is not accepted, so
that names, colours, and the list on the organization's page stay
right. An organization that is missing is added by whoever manages the
register, and the panel says so.

A member has at most one membership per organization. Leaving and
joining again is not recorded as two memberships; the Stationen can tell
it. When an organization merges into another, the memberships stay with
the one the member joined.

### Stationen are dated by semester

A membership has up to 50 Stationen, or none when only the membership
itself is known. A Station has:

- a semester, required, such as "SoSe 2014" or "WS 2014/15";
- a title of at most 100 characters, required, in the member's own
  words, with suggestions: Rezeption, Burschung, Philistrierung,
  Bandverleihung, Ehrenmitglied, Senior, Consenior, Scriptor, Quästor,
  and Fuchsmajor;
- a Bemerkung of at most 500 characters, optional.

The semesters are those of the calendar, from 1945 to next year, not the
semesters the own Verbindung keeps, which often do not reach back that
far. The Stationen are shown by time; those of the same semester stay in
the order they were entered.

### A membership can be over

A membership that ended records the semester it ended in and is marked
"ehemalig". No Station may lie after that semester.

### The profile shows the memberships

The section "Weitere Mitgliedschaften" stands after the Bierfamilie and
before the Kartellverband. Each membership shows the band of the
organization, or the sign of the register for one without colours, its
name, and the time it covers, such as "seit WS 2014/15" or
"WS 2010/11 – SoSe 2013", with its Stationen below. The time begins with
the first Station; without Stationen and an end, none is shown. The
memberships are not part of the Werdegang, which describes the path in
the own Verbindung.

Whoever may change the memberships adds one with "Hinzufügen" and
changes each with "Bearbeiten". Both open the same side panel with the
organization, the Stationen, and "Mitgliedschaft ist beendet".
Organizations the member already belongs to are not offered. An existing
membership can be deleted there, after a confirmation.

The member administration shows the same section for the selected member,
below the data record, with the same permissions as on the profile.

### The organization's page lists the own members

The page of an organization in the register shows "Unsere Mitglieder"
above "Unsere Besuche", for those who may see the memberships of every
member: each member with the latest Station and the time. Former
memberships come last, with "ehemalig" in place of the Station. Members
who left or died are listed only for those who may see former members.
Each name links to the member's profile.

### Four permissions

- **Eigene weitere Mitgliedschaften ansehen** shows the own ones.
- **Eigene weitere Mitgliedschaften bearbeiten** also allows changing
  them.
- **Weitere Mitgliedschaften ansehen** shows those of every member.
- **Weitere Mitgliedschaften bearbeiten** also allows changing them.

A permission for every member includes the one for the own memberships.
No account holds any of them by default; administrators grant them
through statuses, positions, or the Standardrechte (PRD 012). Without
one, the profile does not show the section. A member whose profile
someone may not see answers as if they did not exist.

Whoever sees a membership sees the name and the colours of its
organization, also without the permission to see the register. The name
links to the organization's page only for those who may see the
register. Whoever may change memberships picks organizations by name
without that permission.

### Deleting a member or an organization

Deleting a member deletes their memberships. An organization that a
membership names cannot be deleted from the register.

## Alternative Solutions Considered

-   **Part of the Werdegang:** dropped; the Werdegang describes the path
    in the own Verbindung, and a Charge elsewhere would read like one
    held here.
-   **Free text for the organization:** dropped; the same association
    would appear under many names, without colours and without a list on
    its page.
-   **The semesters of the own Verbindung:** dropped; they begin when the
    own Verbindung started to record them.
-   **Exact dates:** dropped; years later, members remember the semester.
-   **A fixed list of Stationen:** dropped; the terms differ between
    associations.

## Scope

-   Memberships of members in organizations of the register, with
    Stationen, an end, four permissions, the section of the profile and
    the member administration, and
    the list on the organization's page.
-   Not included: several memberships in the same organization,
    memberships in the global search, in the vCard, or on the public
    website, and awards to people who are not members.

## Deferred to TDD

-   The feature, its tables, and its permissions follow the existing
    structure:
    [ADR 001](../architecture/adr/001_application_architecture.md),
    [ADR 027](../architecture/adr/027_identity_and_permissions.md), and
    [ADR 036](../architecture/adr/036_groups_and_object_access.md).
-   Members the caller may not see:
    [ADR 039](../architecture/adr/039_hidden_records_answer_as_missing.md).
