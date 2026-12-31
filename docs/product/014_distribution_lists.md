# Verteiler

## Problem to Solve

An association writes to sets of people that do not match its member
statuses. The previous version of the product offered "categories" for
Rundbriefe that looked like statuses but mixed several things:

- statuses, such as Burschen or Gattinnen;
- a status together with a position, such as "Füchse & Fuchsmajor";
- the part of a status that asked for more mail, such as "besonders
  interessierte Alte Herren", who want the day-to-day news of the
  Aktivitas while most Alte Herren, often older or living far away, do
  not;
- a fact about the person, such as "Hausbewohner".

A second selection, called "Region", narrowed the categories down.
Despite its name it held named lists: "Nutzer Bierkasse" for the
monthly drinks bill, "Entwickler", and geographic regions that members
chose themselves in their profile, at most two each. In practice it was
used for the drinks bill only.

Some choices of members are not reflected at all. Every member decides
whether they get the semester publication printed, the default, or as a
PDF by mail; younger Alte Herren mostly prefer the PDF. Whoever sends
the publication keeps this list by hand.

Some lists must not be left by their members: whoever drinks from the
Bierkasse has to receive the bill, and every Bursch has to receive the
news of the Aktivitas.

PRD 010 sends Rundbriefe to statuses only and defers everything else to
this redesign.

## Success

Whoever writes a Rundbrief picks one named Verteiler, such as the
Bierkasse, without asking who asked for more or less mail.
Members decide themselves which lists they are on wherever the
association allows it, and cannot leave lists they must be on.
Nobody keeps a separate list by hand for the semester publication or
the drinks bill.

## Proposed Solution

A **Verteiler** is a named list of people, configured per installation.
Verteiler such as "Aktivenpost", "Bierkasse", "Zeitung digital", or
"Hannover" are set up by whoever holds "Verteiler einrichten".

Whether a person is on a Verteiler follows from a rule per
status and per position: always, unless they left it, if they joined it, if someone
added them by hand, or never. Members see every Verteiler they are
eligible for in their profile and switch those their rule allows.
Whoever holds "Verteiler-Mitglieder verwalten" adds and removes people
by hand where the rule allows it.

A Rundbrief goes either to one Verteiler or to a selection of statuses
(PRD 010).

## Solution Details

### Rules per status and position decide who is on a Verteiler

A Verteiler has a name, an optional description of one line, such as
"Semesterzeitung als PDF per Mail statt gedruckt per Post.", and a rule
for every status. The description appears in profiles and when writing
a Rundbrief, so members know what a list means before they switch it.
The rule says whether a member of the status is on the list and who may
change it:

| Rule | On the list | The member may change it | Changed by hand |
|---|---|---|---|
| **Immer** | always | no | no |
| **Abmeldbar** | unless the member left it | yes | no |
| **Anmeldbar** | if the member joined it | yes | no |
| **Von Hand** | if someone added them by hand | no | yes |
| **Nie** | never | no | no |

A new Verteiler starts with "Nie" for every status. Examples:

| Verteiler | Rules |
|---|---|
| Aktivenpost | Fux, Bursch: Immer · Alter Herr: Anmeldbar |
| Füchse | Fux: Immer · position Fuchsmajor: Immer |
| Gattinnen-Info | Gattin: Anmeldbar |
| Bierkasse | every member status: Von Hand |
| Zeitung digital | every member status: Anmeldbar |
| Hannover, Norden, … | every member status: Anmeldbar |
| Entwickler | Bursch, Alter Herr: Von Hand; hidden |

Members who have left or died are on no Verteiler, as in PRD 010.

### Positions add rules on top of the status

A Verteiler may also carry a rule for a position, such as "Immer" for
the Fuchsmajor on "Füchse". A position offers the same rules except
"Nie" and starts without a rule. Its rule applies to whoever holds the
position today. It follows the handover period (PRD 005): around the turn
of the semester, the old and the new holder both count.

A member whose status and positions have different rules gets the one
that puts them on the list most firmly, in the order of the table:
Immer, Abmeldbar, Anmeldbar, Von Hand, Nie. A Couleurdame with "Nie" on
"Füchse" who holds no position is not on it; a Bursch who is
Fuchsmajor is, through his position. This firmest rule is "the rule" of
a member everywhere below.

### The current status decides, choices are kept

Membership is computed from the member's current status, the one in
effect today, and the positions they hold today, and is never copied. A
status change therefore moves the member at once, and so does the end of
the handover period after a term: a Bursch who becomes an Alter Herr
leaves "Bursch" and "Aktivenpost" and is on "Alter Herr". He joins
"Aktivenpost" again himself if he wants it.

What a member chose and what was added by hand is kept, but counts only
while the member's current rule allows that kind of change. A
member who joined "Hannover" as a Bursch stays on it as an Alter Herr
if both statuses have "Anmeldbar". Someone added to "Bierkasse" by hand
is not on it while their rule there is "Nie", and is again once a
later status or position allows "Von Hand".

### Members choose their Verteiler in their profile

The profile has a section "Verteiler" (ADR 036). It appears on the
member's own profile and, for whoever holds "Verteiler-Mitglieder
verwalten", on every member's profile; nobody else sees which lists a
member is on. It lists every Verteiler whose rule for the member is not
"Nie", except hidden ones, each with its description:

- "Abmeldbar" and "Anmeldbar" show a switch.
- "Immer" shows "Du bist auf diesem Verteiler." without a switch.
- "Von Hand" shows whether the member is on the list, such as "Du bist
  auf diesem Verteiler. Er wird von der Verwaltung gepflegt.", without a
  switch.

Switching needs "Eigene Verteiler wählen". Whoever lacks it sees the
section without switches.

A member may join any number of Verteiler; the old limit of two
regions does not return.

### Verteiler are set up in the management area

"Verwaltung › Verteiler" lists the Verteiler with their number of
members, for whoever holds "Verteiler ansehen". Whoever holds "Verteiler
einrichten" creates, renames, hides, and deletes Verteiler and sets
their rules per status and position. A hidden Verteiler is missing from
profiles only; Rundbriefe can still go to it.

Deleting a Verteiler deletes the choices of its members and what was
added by hand. It asks for confirmation with the number of members.

### People are added by hand where the rule allows it

The details of a Verteiler list its current members. Whoever holds
"Verteiler-Mitglieder verwalten" adds and removes members there. Only
members whose rule is "Von Hand" can be added; members on the list
by any other rule cannot be removed by hand.

The permission applies to every Verteiler. An association that gives
it to its Kassenwart for the Bierkasse lets him maintain every other
Verteiler with rule "Von Hand" as well.

### Four permissions

| Permission | Allows |
|---|---|
| "Verteiler ansehen" (`distributionLists.view`) | Seeing the Verteiler, their rules, and who is on them |
| "Verteiler einrichten" (`distributionLists.manage`) | Creating, renaming, hiding, and deleting Verteiler and setting their rules |
| "Verteiler-Mitglieder verwalten" (`distributionLists.members.manage`) | Adding and removing people by hand on every Verteiler |
| "Eigene Verteiler wählen" (`distributionLists.own.manage`) | Joining and leaving Verteiler in the own profile where the rule allows it |

"Verteiler einrichten" and "Verteiler-Mitglieder verwalten" each
include "Verteiler ansehen".

Sending a Rundbrief to a Verteiler needs only "Rundbriefe senden"
(PRD 010), for every Verteiler: KCMS lends the writer "Verteiler
ansehen" for reading the chosen list and its members (ADR 027).

## Alternative Solutions Considered

-   **Categories and a narrowing selection, as before.** Rejected:
    selecting the drinks bill meant ticking every category and narrowing
    down; one kind of list covers both.
-   **Opt-in groups beside the statuses.** Rejected: "Aktivenpost" for
    the Aktivitas and the interested Alte Herren would need two
    selections and could still be left by a Bursch.
-   **Verwalter per Verteiler, such as the Kassenwart for the Bierkasse
    only.** Rejected: a permission for every Verteiler is enough for the
    association's trust model.
-   **Keeping a member on an "Anmeldbar" list after a status change.**
    Rejected: the old system moved members with their status, and
    joining again is one switch.
-   **Regions from the members' addresses.** Rejected: members choose
    their regions themselves, as before.
-   **A permission per Verteiler for sending.** Rejected: whoever may
    send Rundbriefe may send to every Verteiler.
-   **Every status as a built-in Verteiler.** Rejected: it let one
    picker mix statuses and lists, but a Rundbrief goes to one
    Verteiler or to statuses, never to a mix. Built-in lists that cannot
    be changed and are not shown in profiles only made the model harder
    to explain.
-   **Combining several Verteiler, or narrowing statuses down by a
    Verteiler.** Rejected: the rules of a Verteiler already say who is
    on it, and a Rundbrief to a list always goes to a single one. "Alte
    Herren in Hannover" cannot be expressed; it was never needed.

## Scope

-   In scope: Verteiler with rules per status and position, hidden
    Verteiler, descriptions, the profile section, adding by hand, and
    the four permissions.
-   Deferred:
    -   an address export of the members not on a Verteiler, such as
        the print run of the semester publication (follow-up PRD)
    -   personalized mails, such as a drinks bill per person
    -   Verteiler as groups for access to files (ADR 036)
    -   an overview of the rules of all Verteiler in one table
    -   adding people by hand from the member record in the
        management area

## Deferred to TDD

-   The feature cut: Verteiler need the current status and positions of
    members from the members feature (ADR 001, ADR 027).
-   The profile section and its edit check:
    [ADR 036](../architecture/adr/036_groups_and_object_access.md).
-   Storing choices and additions by hand so that they survive status
    changes and are removed with the member (`MemberDeletionListener`,
    ADR 036).
