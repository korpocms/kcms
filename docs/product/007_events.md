# Events

## Problem to Solve

A Verbindung lives by its Semesterprogramm: Kneipen, Convente,
Stammtische, lectures, and festivities. Today the program is a PDF or a
page that someone edits by hand. Members copy dates into their own
calendars, miss changes, and cannot tell at a glance whether attendance
is required. Guests and prospective members find only what the
Verbindung remembered to publish. When an event is cancelled, the news
travels by word of mouth.

## Success

Not yet agreed.

## Proposed Solution

Authorized members manage events in the management area. Each event is
internal or public. Logged-in users see the events on the page
"Veranstaltungen" of the app, internal ones only with the right
permission, and subscribe to them in Apple Calendar, Google Calendar,
or Outlook. The same page later appears on the website for guests,
with the public events only. Changes and cancellations reach
subscribed calendars on their next refresh.

Mockup: the "KCMS calendar mockup" canvas, pages Termine and
Veranstaltungen (Website).

## Solution Details

### An event holds what calendar apps understand

An event has a title, a start and an end, or a day for all-day events,
a location name such as "Kneipsaal", an address, a description, an
optional dress code, a Verbindlichkeit, and a visibility. Title, start,
and end are required. An empty address means the house of the
Verbindung. Each event gets a page whose address is generated from its
date and title, such as `/app/events/2027-01-16-weihnachtskneipe`, and
later `/events/2027-01-16-weihnachtskneipe` on the website; it is not
entered by hand.

### Internal events are for members only

The visibility is either internal or public. Everyone may see public
events. Internal events need the permission to see internal events,
which managing events includes. No account has it by default; a later
site setting will grant default permissions to logged-in users who
have not left or died. There are no further audiences per event, and
the Verbindlichkeit is shown only to those who see internal events.

### Verbindlichkeiten are a list the Verbindung names

A Verbindlichkeit says how binding an event is. Those who manage events
configure them with a name, a Kürzel, and an order; a new installation
starts with "inoffiziell" (io), "offiziell" (o), and "hochoffiziell"
(ho). They carry no rules: they do not yet decide who must attend or
who may send regrets, and they have no colors of their own. A
Verbindlichkeit that events use cannot be deleted.

### Events can repeat

An event can repeat daily, weekly, or monthly, every n days, weeks, or
months, until a date; a single event needs no repetition settings.

### A date of a series changes like in a calendar app

Each date of a series can be changed, cancelled, or deleted on its own,
the way Apple Calendar does it. Whoever changes a date of a series
chooses "Nur diesen Termin" or "Diesen und alle folgenden":

-   **Nur diesen Termin:** only this date changes, for example one
    Fuchsenstunde moves from Wednesday to Thursday, gets another room,
    or is cancelled. It stays part of the series: a later change of the
    series, such as a new dress code, still reaches it, except for what
    was changed for this date alone. A deleted date disappears
    everywhere, also from subscribed calendars, and can be restored. A
    changed date can be reset to the series.
-   **Diesen und alle folgenden:** this date and all later ones change,
    for example the Fuchsenstunde moves to Thursday from January on.
    Earlier dates stay as they were. Deleting this date and all
    following ends the series before it.

On the first date of a series, "Diesen und alle folgenden" changes or
deletes the whole series. A single event asks nothing.

Wherever dates are shown, a moved date appears on its new day and time
and notes that it was moved. Subscribed calendars show the same changes
as the app, as if they had been made in the calendar app itself.

### A cancelled event stays visible

An event, or a date of a series, can be cancelled, and the
cancellation can be taken back. Cancelling is an action of its own, not
a field of the edit form. A cancelled event stays in lists, calendars,
and subscriptions and is recognizable as cancelled everywhere.
Subscribed calendars show "Abgesagt: " before its title, because Apple
Calendar shows a cancelled event like any other. To remove an event
completely, it is deleted. There is no tentative state; an uncertain
date is written into the title or description.

### Times appear the way a Verbindung writes them

Events are entered with their exact start and end time. Wherever a
start is shown, one on the full hour reads "20 Uhr s.t.", one at a
quarter past "20 Uhr c.t.", and others "19:30 Uhr"; where space is
tight, "Uhr" is left out. End times never get a suffix. Nothing is
added to titles or descriptions, and subscribed calendars receive the
exact times.

### Those who manage events find all of them in one place

The management shows all events by month, opening at the current month
and continuing into the past and the future as the user scrolls,
without sections per semester. A search covers title, location,
address, description, and dress code of all events. The details of an
event can be opened on every screen size, and from there its page.
Events can be created, changed, cancelled, duplicated, and deleted. The
details of a series list its next dates, each of which can be opened
and changed on its own, and its changed and deleted dates; a deleted
date can be restored from there.

### "Veranstaltungen" shows the program as a calendar or a list

The page "Veranstaltungen" shows public events to every logged-in user
and internal events as well to those who may see them. Later the same
page appears on the website, where visitors who are not logged in see
the public events. The events can be seen as a month calendar, the
default, or as a list. Both open on the current month and continue
into the future and the past as the user scrolls; the user can jump to
any month and back to today. The page always tells which month and
which semester are in view. Past events stay visible but recede, and
today is marked. Those who see internal events also see each event's
Verbindlichkeit. Choosing an event shows its details without leaving
the page, with a way to its own page. On the website, visitors who are
not logged in will not be able to go back before the start of the
current semester.

### Calendars subscribe through a link

Every logged-in user can subscribe through a personal link in the
settings. It shows exactly the events the account may see in the app,
checked on every refresh. The link stays available and can be renewed,
for example after a leak; the old link stops working at once. The
settings point out that calendar providers fetch subscriptions through
their own servers. A public feed with the public events serves the
website. Feeds are only served over HTTPS.

### Restricted addresses look like missing ones

An address that does not exist and an address the visitor may not see
answer the same way, for events, persons, and pages alike. A visitor
who is not logged in learns that the page may be visible only to
members and can log in, returning to the same address afterwards. A
logged-in member is told only that the page was not found. Nobody can
tell from the answer whether something exists.

## Alternative Solutions Considered

-   **Fixed rules per Verbindlichkeit:** each level would carry a rule
    such as "Abmeldung möglich" and a color. Dropped until attendance is
    tracked; until then the rules would decide nothing.
-   **Tentative events:** calendar apps ignore the state, so a note in
    the title serves as well.
-   **A c.t. checkbox:** the exact time already says it, and calendar
    apps need the exact time.
-   **Audiences per event, such as only Aktivitas:** dropped; internal
    means members.
-   **Sections by semester in the management:** dropped; one list by
    month with a search is enough.
-   **A legend of the colors and marks:** dropped; it took more room
    than it explained.
-   **Removing months that scrolled far away:** a Verbindung has too few
    events for this to matter.
-   **A "403" for restricted pages:** it reveals that something exists
    at the address; the 404 with its hint explains the same to members.
-   **Changes only for whole series:** a changed date was removed from
    the series and created again as a single event. Dropped: the new
    event lost its link to the series, so later changes of the series
    missed it, and the separate "ausfallen lassen" and "absagen" read
    the same in German.

## Scope

-   Single and repeating events with the fields above, cancellation,
    duplication, and deletion; dates of a series changed, cancelled, or
    deleted for this date only or for this and all following.
-   Management of events and Verbindlichkeiten.
-   The public and the personal calendar feed.
-   The page "Veranstaltungen" in the app; on the website once the
    pages feature exists.
-   Not included: registrations and regrets, attendance, reminders,
    attachments, images, and colors per Verbindlichkeit.

## Deferred to TDD

-   Data model, recurrence, time zone, and feeds:
    [ADR 038](../architecture/adr/038_events_and_calendar_feeds.md).
-   The calendar block, addresses below a page, missing and restricted
    content, and path language:
    [ADR 021](../architecture/adr/021_public_page_rendering_and_seo.md)
    and
    [ADR 023](../architecture/adr/023_block_type_and_plugin_extension_contract.md).
-   The return to the requested address after the login:
    [ADR 030](../architecture/adr/030_session_and_login.md).
