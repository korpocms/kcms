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

Authorized members manage events right on the page "Veranstaltungen",
where everyone looks for them. Each event is internal or public. Logged-in users see the events on the page
"Veranstaltungen" of the app, internal ones only with the right
permission, and subscribe to them in Apple Calendar, Google Calendar,
or Outlook, or sync them to their devices. The same page later appears
on the website for guests, with the public events only. Changes and
cancellations reach subscribed calendars on their next refresh and
devices on their next sync.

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
which managing events includes. No account has it by default; administrators
can make it one of the Standardrechte of every logged-in user who has
neither left nor died (PRD 012). There are no further audiences per event, and
the Verbindlichkeit is shown only to those who see internal events.

### Verbindlichkeiten are a list the Verbindung names

A Verbindlichkeit says how binding an event is. Those who manage events
configure them with a name, a Kürzel, and an order; a new installation
starts with "inoffiziell" (io), "offiziell" (o), and "hochoffiziell"
(ho). They carry no rules: they do not yet decide who must attend or
who may send regrets, and they have no colors of their own. A
Verbindlichkeit that events use cannot be deleted.

### A cancelled event stays visible

An event can be cancelled, and the cancellation can be taken back. A
cancelled event stays in lists, calendars,
and subscriptions and is recognizable as cancelled everywhere.
Subscribed calendars show "Abgesagt: " before its title, because Apple
Calendar shows a cancelled event like any other. To remove an event
completely, it is deleted. There is no tentative state; an uncertain
date is written into the title or description.

### Times appear the way a Verbindung writes them

Events are entered with their exact start and end time. Wherever a
start is shown, one on the full hour reads "20 Uhr s.t.", one at a
quarter past "20 Uhr c.t.", and others "19:30 Uhr"; where space is
tight, "Uhr" is left out. End times never get a suffix. An event can
last until the end of its day instead of a set end; it then ends one
second before midnight and reads "bis Tagesende". Nothing is
added to titles or descriptions, and subscribed calendars receive the
exact times.

### Those who manage events do it on "Veranstaltungen"

There is no separate management page for events. Those who may manage
events see on the page "Veranstaltungen" a button for a new event, and
in the details of every event the ways to change, cancel, duplicate,
and delete it. Everyone else sees the page without these buttons.
For those who also manage Chargiertermine, the button for a new event
becomes a split button whose menu offers "Neuer Chargiertermin"
(PRD 016).
Choosing a day in the calendar starts a new event on that day at
20:15; with Option or Alt held down, it starts a Chargiertermin for
those who manage them (PRD 016). A new event lasts until the end of its
day unless an end is set.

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
the page: on a wide screen in a panel beside the calendar or list, which
stays usable, so the next event is one press away; on a narrow screen
over the dimmed page. The open event is marked in the calendar and the
list. The panel grows into the event's own page, which shows the
description beside the facts on a wide screen, and those who manage
events edit it from its footer and duplicate or delete it from its
menu. On the website, visitors who are
not logged in will not be able to go back before the start of the
current semester.

### Calendars subscribe through a link

Every logged-in user can subscribe through a personal link in the
settings. It shows exactly the events the account may see in the app
and the Chargiertermine it takes part in
([PRD 016](016_chargieren.md#only-participants-get-chargiertermine-in-their-calendar)),
checked on every refresh. The link stays available and can be renewed,
for example after a leak; the old link stops working at once. The
settings point out that calendar providers fetch subscriptions through
their own servers, and that a device that already syncs the calendar
would show every event twice when it also subscribes. A public feed with
the public events serves the website. Feeds are only served over HTTPS.

### Devices sync the calendar

Every logged-in user can also set up the calendar on an iPhone, a Mac, or
an Android phone under "Geräte" in the settings, with the server, the
username, and a Gerätepasswort. Adding and removing devices is described
in [PRD 005](005_member_administration.md#devices-sync-contacts-and-the-calendar).
The calendar holds exactly the dates of the personal link, from one year
back, and can only be read: changes made on a device never reach KCMS.

The personal link stays, because Google Calendar and Outlook cannot be
relied on to sync this way.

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
-   **A separate management page with a search:** dropped; events are
    managed where members look for them, and the month picker finds
    the month of an event.
-   **A legend of the colors and marks:** dropped; it took more room
    than it explained.
-   **Removing months that scrolled far away:** a Verbindung has too few
    events for this to matter.
-   **A "403" for restricted pages:** it reveals that something exists
    at the address; the 404 with its hint explains the same to members.
-   **Repeating events:** repeating events were removed during
    development; each date is its own event.

## Scope

-   Single events with the fields above, cancellation, duplication, and
    deletion. Each date is an event of its own; events do not repeat
    for now, and events that repeated before are gone.
-   Management of events and Verbindlichkeiten.
-   The public and the personal calendar feed.
-   The calendar on devices, read-only.
-   The page "Veranstaltungen" in the app; on the website once the
    website feature exists.
-   Not included: registrations and regrets, attendance, reminders,
    attachments, images, and colors per Verbindlichkeit.

## Deferred to TDD

-   Data model, time zone, and feeds:
    [ADR 038](../architecture/adr/038_events_and_calendar_feeds.md).
-   The calendar block, addresses below a page, missing and restricted
    content, and path language:
    [ADR 021](../architecture/adr/021_public_page_rendering_and_seo.md)
    and
    [ADR 023](../architecture/adr/023_block_type_and_plugin_extension_contract.md).
-   The return to the requested address after the login:
    [ADR 030](../architecture/adr/030_session_and_login.md).
