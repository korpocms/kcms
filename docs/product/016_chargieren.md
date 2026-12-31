# Chargieren

## Problem to Solve

A Verbindung sends a Chargenabordnung to the Stiftungsfeste and
Kneipen of other Verbindungen, to Kommerse, to Verband events such as
the VV, and to processions. The Scriptor issues the dates at the start
of each semester as a Chargierkalender. Who went where is remembered by
those who were there; years later nobody can say how often the
Verbindung was at a Stiftungsfest or who chargierte there.

The previous version of the product had a second calendar for these
dates. Members with the right permission entered a date, the host
Verbindung, and a name. Members who joined the Chargenabordnung pressed
a button to take part, and their profile then said where they had
chargiert. Its main purpose was documentation, but it helped to
coordinate who goes as well.

These dates are not events of the own Verbindung (PRD 007): someone
else hosts them, the precise time is often unknown, they are for the
Chargierten only, and what matters is who took part.

## Success

Not yet agreed.

## Proposed Solution

Chargiertermine are a feature of their own, separate from events. A
Chargiertermin has a name and a date, and optionally a time, a
location, a dress code, and a host from the register "Korporationen"
(PRD 015). Members sign up for the Chargenabordnung themselves,
also afterwards; whoever manages Chargiertermine adds and removes
participants. Chargiertermine appear on the page "Veranstaltungen"
beside the events, with a filter, and on the page of the host. The
start page, the personal calendar feed, and the synced calendar show
them to their participants only.

## Solution Details

### A Chargiertermin needs a name and a date

A Chargiertermin has:

- a name, required, such as "125. Stiftungsfest";
- a date, required, always a single day;
- a start time, optional; without one, it is an all-day entry in the
  calendar and the feed, and with one it lasts until the end of the
  day;
- a location, optional;
- a dress code, optional;
- a host, optional, picked from the register.

Dates without a host from the register, such as the KV-VV or the
Fronleichnamsprozession, say everything in their name. Wherever a
Chargiertermin is listed, its host follows its name, such as
"125. Stiftungsfest · KStV Rheno-Guestphalia Münster".

A Chargiertermin can be cancelled and the cancellation taken back, like
an event; a cancelled Chargiertermin stays visible and is recognizable
as cancelled. Whoever manages Chargiertermine can delete one.

Each Chargiertermin has a page of its own, whose address is generated
from its date and name, like the page of an event.

### Chargiertermine are always internal

Chargiertermine are never public and never appear on the website.
Seeing them needs the permission **Chargiertermine sehen**. Creating,
changing, cancelling, and deleting them, and adding and removing
participants, needs **Chargiertermine verwalten**, which includes
seeing them. No account holds either by default.

Whoever sees a Chargiertermin sees the name of its host and the names
of its participants. The host links to its page in the register only
for those who may see the register, a participant to their profile only
for those who may see members. Whoever manages Chargiertermine picks
hosts and participants by name without either permission.

### Everyone who sees a Chargiertermin can sign up

The details of a Chargiertermin show its participants and a button
"Ich chargiere mit", or "Abmelden" for those already signed up. Signing
up works for past dates as well, without a time limit, so members can
record afterwards where they went. Only attendance is recorded, not the
position in the Chargenabordnung.

Signing up needs an account linked to a member. Nobody signs up for a
cancelled Chargiertermin; those already signed up can still sign off.

Whoever manages Chargiertermine adds any member as participant and
removes participants. Members remove themselves also when someone else
added them. A member who left stays recorded; a deleted member
disappears from every Chargiertermin.

### Chargiertermine appear on "Veranstaltungen"

For those who may see Chargiertermine, the page "Veranstaltungen" shows
them beside the events, in the month calendar and in the list, set
apart from the events. A filter shows events, Chargiertermine, or both;
it starts with both and is remembered on each device. Choosing a
Chargiertermin shows its details, with its participants and the button
to sign up, without leaving the page.

### New Chargiertermine start from the button for new events

Dates are mostly entered in a burst before a semester, so a new event
must stay a single click. For those who may manage both, "Neuer
Termin" becomes a split button, as in Material 3 or shadcn/ui:
its main part still starts an event with one click, and its arrow part
opens a menu with "Neuer Chargiertermin". The design system gains the
split button for this. Those who may
manage only Chargiertermine get "Neuer Chargiertermin" as the button.
A new Chargiertermin starts without a time.

Choosing a day in the calendar follows the button: it starts an event,
and with the Option key on a Mac, or Alt on Windows and Linux, held down
it starts a Chargiertermin on that day. Those who may manage only
Chargiertermine start one with a plain click. The key is a shortcut
only; the menu stays the way that works on every device.

### The host's page lists the visits

The page of an organization in the register shows, for those who may
see Chargiertermine, every Chargiertermin it hosted with its number of
participants, newest first, under "Unsere Besuche". Cancelled ones are
listed too and are recognizable as cancelled.

### The start page shows the own Chargiertermine

The card "Nächste Termine" on the start page
([PRD 005](005_member_administration.md#the-start-page-shows-what-is-coming-and-what-is-left-to-do))
lists the coming Chargiertermine the member is signed up for among the
events, ordered by date, set apart from them and marked "du chargierst
mit". The card does not grow for them, so a Chargiertermin takes the
place of a later event.

The Zeitstrahl of the start page shows the Chargiertermine the member
is signed up for as well, past and coming, under the same rules. Other
Chargiertermine appear in neither. The pages of the semesters show
none, since they describe the own Verbindung's semester.

### Only participants get Chargiertermine in their calendar

The personal calendar feed (PRD 007) contains a Chargiertermin only for
the members signed up for it, including those added by someone else.
Removing a participant or signing off removes the date from their feed
on its next refresh; a cancelled Chargiertermin stays in the feed with
"Abgesagt: " before its name. The feed still contains only what its
account may see. The public feed never contains Chargiertermine.

Devices that sync the calendar
([PRD 007](007_events.md#devices-sync-the-calendar)) get the same
Chargiertermine as the personal feed, under the same rules.

## Alternative Solutions Considered

-   **One kind of event with a type "Chargiertermin":** dropped.
    Chargiertermine differ in host, required fields, audience,
    participation, and what they leave behind; events would carry fields
    and rules that only one type uses.
-   **A second calendar page:** dropped; members look for dates on
    "Veranstaltungen", and the filter separates the two.
-   **A required host from the register:** what the previous version
    required. Dropped; Verband events and processions have no host
    Verbindung.
-   **Recording the position in the Chargenabordnung:** dropped;
    attendance is enough for the documentation.
-   **Only members or only managers record participation:** dropped;
    members record what they remember, and managers complete it.
-   **Chargiertermine in every personal feed:** dropped; most members
    never chargieren.

## Scope

-   Chargiertermine with the fields above, cancellation, and deletion.
-   Signing up and signing off, also afterwards, and participants
    managed by whoever manages Chargiertermine.
-   Chargiertermine on "Veranstaltungen" and on the host's page, and
    for their participants on the start page with its Zeitstrahl, in the
    personal feed, and in the synced calendar.
-   Later: participation in the Werdegang (PRD 005), so a profile says
    where its member chargierte.
-   Not included: chargieren at the own events, positions in the
    Chargenabordnung, reminders, a Chargierkalender to print or send,
    Chargiertermine of several days, and Chargiertermine in the global
    search and on the pages of the semesters.

## Deferred to TDD

-   The feature, its tables, and its permissions follow the existing
    structure:
    [ADR 001](../architecture/adr/001_application_architecture.md) and
    [ADR 027](../architecture/adr/027_identity_and_permissions.md).
-   The personal feed and the page "Veranstaltungen" with
    Chargiertermine; cancellation and page addresses as for events:
    [ADR 038](../architecture/adr/038_events_and_calendar_feeds.md).
-   Chargiertermine in the synced calendar:
    [ADR 046](../architecture/adr/046_contacts_sync.md).
-   Missing or restricted Chargiertermine:
    [ADR 039](../architecture/adr/039_hidden_records_answer_as_missing.md).
