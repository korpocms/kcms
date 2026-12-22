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

A Verbindlichkeit says how binding an event is. Konfiguration ›
Verbindlichkeiten lists them with name, Kürzel, and order; a new installation starts with
"inoffiziell" (io), "offiziell" (o), and "hochoffiziell" (ho). They
carry no rules: they do not yet decide who must attend or who may send
regrets. All Verbindlichkeiten look the same; the Kürzel tells them
apart. A Verbindlichkeit that events use cannot be deleted.

### Events can repeat

"Wiederholung hinzufügen" adds a repetition: daily, weekly, or monthly,
every n days, weeks, or months, until a date. Single dates of a series
can be skipped. A change applies to the whole series; to change one
date, the date is skipped and a single event is created for it.

### A cancelled event stays visible

"Termin abgesagt" in the event's edit dialog marks it as cancelled;
unticking it takes the cancellation back. A cancelled event stays in
lists, calendars, and subscriptions, crossed out and marked "abgesagt".
Subscribed calendars show "Abgesagt: " before its title, because Apple
Calendar shows a cancelled event like any other. To remove an event
completely, it is deleted. There is no tentative state; an uncertain
date is written into the title or description.

### Times appear the way a Verbindung writes them

The editor stores the exact start and end time. Lists, details, and
calendars show a start on the full hour as "20 Uhr s.t." and a start at
a quarter past as "20 Uhr c.t."; other starts as "19:30 Uhr". In the
calendar grid the same starts read "20 s.t.", "20 c.t.", and "19:30".
End times never get a suffix. Nothing is added to titles or
descriptions, and subscribed calendars receive the exact times.

### Events are managed under Verwaltung › Termine

The management area lists events in a master-detail view, one list
with month headings that opens at the current month and continues into
the past and the future as the user scrolls. A search covers title,
location, address, description, and dress code of all events. The
detail links to the event's page in a new tab. Verbindlichkeiten follow
right below Termine in the management navigation. Duplicating and
deleting are in the event's action menu; skipped dates of a series can
be restored.

### "Veranstaltungen" shows a list and a calendar

The page "Veranstaltungen" in the app's main navigation shows public
events to every logged-in user and internal events as well to those who
may see them. Later the same page appears on the website, where
visitors who are not logged in see the public events. A switch
toggles between a list and a month calendar; both open on the current
month and continue as the visitor scrolls, into the future and into the
past. A month picker and "Heute" jump directly. Past events stay in
view, muted; the list marks today with a line. Members see each event's
Verbindlichkeit; a legend explains public, internal, cancelled, and
past. On the website, visitors who are not logged in will not be able
to go back before the start of the current semester.

### Calendars subscribe through a link

"Kalender abonnieren" in Einstellungen offers the public feed and a
personal link that shows exactly the events the account may see in the
app, checked on every refresh. The personal link is shown once when it
is created; renewing it replaces it, for example after a leak. Feeds
are only served over HTTPS.

### Restricted addresses look like missing ones

An address that does not exist and an address the visitor may not see
answer the same way, for events, persons, and pages alike. A visitor
who is not logged in sees "Seite nicht gefunden" with the note that the
page may be visible only to members, and "Anmelden und erneut
versuchen", which returns to the same address after the login. A
logged-in member sees a plain "Seite nicht gefunden". Nobody can tell
from the answer whether something exists.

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
-   **Removing months that scrolled far away:** a Verbindung has too few
    events for this to matter.
-   **A "403" for restricted pages:** it reveals that something exists
    at the address; the 404 with its hint explains the same to members.

## Scope

-   Single and repeating events with the fields above, cancellation,
    duplication, and deletion.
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
