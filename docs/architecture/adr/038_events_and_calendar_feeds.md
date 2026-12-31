# ADR 038: Events and Calendar Feeds

-   **Number:** 038
-   **Status:** Proposed
-   **Date:** 2026-12-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [028_server_side_rendering.md](./028_server_side_rendering.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [046_contacts_sync.md](./046_contacts_sync.md)

## Context

PRD 007 introduces events: internal or public, cancellable, and shown in the app, on the website, and in calendar apps
that subscribe to a feed. Apple Calendar, Google Calendar,
and Outlook read iCalendar (RFC 5545) and fetch subscriptions with
plain `GET` requests, without a session. The API accepts only `POST`
(ADR 032), and public pages must not depend on browser JavaScript for
their content (ADR 021).

A test with Apple Calendar showed that it ignores `STATUS:TENTATIVE`
and `STATUS:CANCELLED` in the display, cuts a location at an unescaped
comma, and subscribes to `webcal://` only over HTTPS.

## Decision Drivers

-   Calendar apps must show the same events, times, and cancellations as
    the website.
-   A subscription must never show more than its account may see in the
    app, also after permissions change.
-   Events must keep their local time across daylight saving.
-   Runs on shared hosting with Composer packages only (ADR 005).
-   As little own code for date and iCalendar rules as possible.

## Considered Options

### Option 1: Write iCalendar and expand repetitions ourselves

**Advantages:**

-   No dependency.

**Disadvantages:**

-   Escaping, line folding, time zones, and repetition rules are easy
    to get subtly wrong; the comma in the test location is one example.

### Option 2: Use `sabre/vobject`

The iCalendar library of sabre/dav, also used by Nextcloud
(BSD-3-Clause).

**Advantages:**

-   Writes valid iCalendar, including escaping and time zones.
-   Expands repetitions with exceptions for any date range, for the
    feeds and for the website alike.

**Disadvantages:**

-   A dependency of moderate size.

### Option 3: A JavaScript calendar library on the website

Such as FullCalendar or Schedule-X, fed with the feed or JSON.

**Advantages:**

-   Week and day views without own work.

**Disadvantages:**

-   The calendar exists only with JavaScript, against ADR 021, and adds
    a second public rendering path and a styled third-party bundle.
-   None of them scrolls through months endlessly.

## Decision

Adopt option 2 for iCalendar and repetitions. Render the website's
list and month calendar on the server and enhance them with a small
script; do not adopt option 3.

### The events feature

-   `Features/Events` in the backend and `features/events` in the
    frontend hold events, Verbindlichkeiten, feeds, and their
    management, in the three layers of ADR 001.
-   Permissions: `events.view` to see public events, always granted
    (ADR 030); `events.internal.view` to see internal events, implying
    `events.view`; `events.manage` to change events and
    Verbindlichkeiten, implying `events.internal.view`. Installation
    grants nothing; administrators can grant them to every logged-in
    user who has neither left nor died as default permissions
    (ADR 047).
-   The feature decides visibility from the principal it receives; the
    API, the feeds, and the event source of the website feature (ADR 023)
    all use the same rule.
-   The Verbindlichkeit of an event is member information: responses
    contain it only for principals with `events.internal.view`.
-   Events are managed on the page "Veranstaltungen"; there is no
    separate management page. The answer with the dates of a range says
    whether the principal holds `events.manage` (`canManage`), so the
    page offers the actions; every operation checks the permission
    again. Semester periods come through an
    extension port, implemented in `App/Workflows` with the facade of
    the Semesters feature, which lends `semesters.view` to everyone who
    may see events. The dates of a range carry the semesters that
    overlap it, so the page names the semester of the month in view;
    the website's lower bound for visitors who are not logged in will
    use the same port.

### Data

-   **`events_event`:** ID, which is also the iCalendar `UID`; title;
    description; location name; address; dress code; start and end;
    all-day flag; public flag; Verbindlichkeit; slug; cancellation time;
    repetition (frequency, interval, end date), which no event uses for
    now (see Repetitions); sequence; creation and change times.
-   **`events_skip`, `events_cancelled_date`:** the skipped and the
    cancelled days of a series; empty for now (see Repetitions).
-   **`events_obligation`:** name, Kürzel, and order. A Verbindlichkeit
    in use cannot be deleted.
-   **`events_feed_token`:** an account reference, the account's feed
    token, and its creation time; one per account.
-   **Time zone:** start and end are stored as UTC timestamps, like all
    other times in KCMS. Everything that turns them into dates and times
    of day, such as display, the month grid, and the feeds, uses the
    instance's time zone, so an event at 20:00 stays at 20:00 in summer
    and winter. All-day events store dates only: start and end hold
    the first and the last day at midnight, without a zone, and the
    API sends them as midnight of those days in the instance's time
    zone.
-   **Instance time zone:** one system setting. Until it exists, the
    code assumes `Europe/Berlin` in a single place that the setting
    replaces later. Events do not store a time zone.
-   **API:** every event carries its start and end as UTC timestamps
    together with a `timeZone`, the instance's IANA time zone such as
    `Europe/Berlin`, which is the same for all events. The frontend
    shows and edits times in that time zone, never in the browser's,
    so a member abroad still sees "20 Uhr c.t." for a Kneipe at 20:15
    in Berlin. It converts with `@internationalized/date`, which the
    frontend already uses; saving sends UTC timestamps again.
-   **Slug:** generated from date and title when an event is created, in
    ASCII (ADR 021), and kept when the title changes, so links stay
    valid.

### Repetitions

Repeating events have no API and no UI for now: every event is a single
event, and each further date is an event of its own. Series that
existed during development were deleted. The domain model and the data
access of repetitions stay, with the repetition columns of
`events_event` and the tables `events_skip` and `events_cancelled_date`,
so repetitions can return without a migration:

-   Daily, weekly, or monthly; every n units; until a date. These map
    one to one to `RRULE`.
-   Repetitions are expanded per requested date range with
    `sabre/vobject` in the instance's time zone. A skipped date is left
    out; a cancelled date stays and is marked as cancelled.
-   In the feeds, a skipped date is an `EXDATE`, and a cancelled date a
    `VEVENT` with the series' `UID` and its start as `RECURRENCE-ID`.

Deferred with repetitions: changing dates of a series the way calendar
apps do, for this date only ("Nur diesen Termin") or for this date and
all following ("Diesen und alle folgenden"), with an `events_exception`
table for changed dates and split series held together by a series ID.
It needs its own decision when repetitions get an API again.

### Cancellation and changes

-   `cancelled_at` marks a cancelled event; clearing it takes the
    cancellation back. There is no tentative state.
-   Every change increments the event's `sequence`, which the feeds
    write as `SEQUENCE`, so calendar apps replace their copy.

### Feeds

-   `GET /feeds/events.ics` is the public feed. `GET /feeds/<token>.ics`
    is an account's personal feed. Both have their own front controller
    under the reserved segment `/feeds/` (ADR 021).
-   A personal feed request resolves the token through the events
    facade to an account, the account through the `Access` facade to a
    principal, and renders the feed for that principal. `App/Composition`
    coordinates the two features. `Access` gains a facade method that
    builds the principal of an account without a session; a blocked or
    deleted account yields an anonymous principal.
-   An unknown token answers `404`. Renewing the token replaces the old
    one at once.
-   The token is stored, so the app always shows the account its
    personal feed address and offers to renew it. The settings show
    only the personal feed; the public feed is for the website.
-   A feed contains events from one year back onward, with their exact
    times, `TZID` and the matching `VTIMEZONE`, location name and
    address as `LOCATION`, and the dress code in the description.
-   A cancelled event keeps its place with `STATUS:CANCELLED`,
    `TRANSP:TRANSPARENT`, and "Abgesagt: " before its `SUMMARY`; the
    prefix is the only sign Apple Calendar shows.
-   Feeds are served over HTTPS, except in local development, and with
    `Cache-Control: private`.
-   Devices can also sync the calendar with CalDAV (ADR 046). It holds the
    same events as the personal feed, by the same rule.

### Dates of other features

Chargiertermine (PRD 016) are a feature of their own, not a kind of
event; the events feature does not know them. The feature `Chargieren`
has the permissions `chargieren.view` and `chargieren.manage`, which
implies it and is needed for every change but signing oneself up or
off; installation grants neither. Its tables are `chargieren_date` and
`chargieren_participant`, and a Chargiertermin has its page at
`/app/chargieren/<slug>`. The names of hosts and members come through
two extension ports, `HostDirectory` and `MemberDirectory`, for which
`App/Workflows` lends `organizations.view` and `members.view` to
everyone who may see Chargiertermine. Hosts are chosen by name: where
organizations share type, name, and city, those no longer active carry
their status, such as "(aufgelöst)".

They join the events in three places, all through `App`:

-   **Personal feed:** the events feature declares the extension port
    `FurtherEntries` for the dates other features have for a principal,
    as it does for semesters. `App/Workflows` implements it with the
    facade of the Chargieren feature, which returns the Chargiertermine
    the account takes part in, from one year back onward, and none
    without `chargieren.view`; nothing is lent. An entry carries a `UID`,
    a title, a start and end or an all-day date, a location, a dress
    code, its cancellation, and its sequence; the events feature writes
    it into the same calendar with the same rules as an event. The
    calendar on devices (ADR 046) has the same entries. The port is never
    asked for an anonymous principal, so neither the public feed nor the
    feed of a blocked account has any.
-   **`UID`:** that of an event is its bare ID. An entry's ID starts with
    the name of its feature, `chargieren-<id>`, so the two never collide.
    It never changes.
-   **Failures:** entries that cannot be read, also because the name of a
    host cannot, fail the whole feed and the calendar on devices with
    `500`. They are never left out: calendar apps would delete their
    copies.
-   **The page "Veranstaltungen":** the frontend `app` layer composes
    the page from the events feature and the Chargieren feature. Each
    feature loads its own dates through its own API; the page merges
    them in the month grid and the list, offers the filter, and turns
    the button for a new event into a split button when the user may
    manage both. The filter is remembered through the core storage
    module.
-   **The start page:** the card "Nächste Termine" and the Zeitstrahl
    show the Chargiertermine the user takes part in among the events,
    merged by the frontend `app` layer in the same way.

A Chargiertermin refers to members and to an organization of the
register by ID, without foreign keys. `App/Workflows` keeps these
references true when something is deleted:

-   **A deleted member** is removed from every Chargiertermin, through
    the deletion port of the Members feature. Deleting a member lends
    `chargieren.manage` for it.
-   **An organization that is the host** of a Chargiertermin, also of a
    past or cancelled one, cannot be deleted. The Organizations feature
    asks through a port; deleting an organization lends `chargieren.view`
    for the question. A failed answer refuses the deletion.
-   **A deleted Chargiertermin** takes its participants with it and
    leaves the feeds and devices of all of them.

### Times on screen

The display rule of PRD 007, full hour as "20 Uhr s.t." and a quarter
past as "20 Uhr c.t.", applies to start times on screen only. It exists
once in PHP for the website and once in TypeScript for the app, both
tested against the same table of cases: `EventTime` of the website
feature with `EventTimeTest`, and `time-text.ts` of the core `i18n`
module with its unit tests, so every feature shows times by the same
rule. It takes wall clocks, which the view models read from UTC
timestamps with `wall-clock.ts` of the core `clock` module. Feeds and
stored data use the exact time.

### The page "Veranstaltungen"

-   Until the website feature exists, the page lives in the app at
    `/app/events`, with an event's page at `/app/events/<slug>`. It
    loads the dates of all visible events for a date range, and the event page by its slug; an event the viewer may
    not see answers like a missing one (ADR 039). The list and the month
    grid open on the current month and load further months in both
    directions as the user scrolls, with the same rules as the website
    below.
-   On the website the same page will live at `/events` and
    `/events/<slug>`; the app's links then move there.

### The website's list and calendar

The first block is `core/events/v1`, a plain list of the next dates
without links (ADR 023). The calendar below and the pages of single
events on the website are deferred.

-   The event calendar block of the website feature renders a list and a
    month grid from the event source port (ADR 023). Query parameters
    `from=YYYY-MM` and `view=list|month` select the start month and the
    view; without them the block opens on the current month.
-   The server renders a few months as sections, each marked with its
    month, between a link to earlier and a link to later months. Without
    JavaScript these links page through the months.
-   A block asset script of a few dozen lines watches both links, loads
    their addresses, and inserts the new month sections below or above,
    compensating the scroll position when it inserts above. It updates
    `from` in the address bar to the month in view. Months that scroll
    away stay in the page.
-   Each month of the grid is at least as high as the screen; scrolling
    is continuous, not paged.
-   For visitors who are not logged in, the server clamps `from` to the
    start of the current semester and omits the link to earlier months.

## Rationale

`sabre/vobject` removes the error-prone part, escaping and time zones,
from both the feeds and the website, which therefore show the same
dates. Resolving the principal on every feed request keeps
subscriptions in step with permissions. UTC timestamps keep the stored
data independent of any time zone, and showing them in the instance's
time zone keeps them stable across daylight saving. Server-rendered months keep the
calendar readable without JavaScript, and appending months is enough
for the number of events a Verbindung has.

Repeating events were removed from the API and the app during
development: a series needs rules for changing single dates, and the
rules that were built, skipping a date and creating it anew, lost the
date's link to its series. Single events cover the program of a
Verbindung for now. Keeping the domain model and the schema lets
repetitions return without a migration.

## Consequences

### Positive Consequences

-   One visibility rule for app, website, feeds, and synced devices.
-   Calendar apps receive correct escaping and time zones.
-   The website's calendar works without JavaScript and for search
    engines.

### Negative Consequences / Trade-offs

-   A new dependency and a new reserved path segment.
-   A regular event, such as a weekly Stammtisch, is entered once per
    date.
-   The domain model of repetitions is kept without any caller.
-   Changes reach subscribed calendars only on their next refresh, which
    Google Calendar may delay by a day.

### Neutral Consequences

-   The website's list and calendar wait for the website feature and core
    `Rendering`; the app's page and the feeds do not.

## Implementation Notes

-   Add `sabre/vobject` through Composer and declare any PHP extensions
    it requires in `composer.json`.
-   Read the instance time zone from one place, for now a constant
    `Europe/Berlin`; a later system setting replaces it.
-   Index `events_event` by start so a month or a feed range is one
    range query; repeating events are selected by their start and end
    date of repetition.
-   Generate the API from the spec as for other features (ADR 029).

## Security Considerations

-   A personal feed token grants read access to internal events without
    a login. Generate it with 32 random bytes, show it only to its
    account, never log it, and let the account renew it. It is stored
    as is so its account can see it again: whoever reads the database
    can read the internal events, which they can read there anyway.
-   Calendar providers such as Google and Apple fetch subscriptions from
    their own servers, so internal events of a subscribed personal feed
    pass through them. The subscribe dialog says so.
-   Resolve the principal on every feed request; a cached feed must
    never outlive a permission change.
-   The public feed and the website for visitors who are not logged in
    contain public events only. Enforce the lower bound for those
    visitors on the server.

## Open Questions

-   [x] Where does the site setting with default permissions for
    logged-in users live? In `Access`, as the group
    `access.signed-in:all` (ADR 047).
-   [ ] Where does the instance time zone setting live, and who may
    change it?
-   [ ] How do Google Calendar and Outlook display cancelled events?
    Test on a staging instance once the feeds exist.

## References

-   [RFC 5545: iCalendar](https://www.rfc-editor.org/rfc/rfc5545)
-   [sabre/vobject](https://sabre.io/vobject/)
-   docs/product/007_events.md
-   docs/product/016_chargieren.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Name the permissions,   Project stakeholders
                          tables, page, and
                          directories of the
                          Chargieren feature; add
                          the start page
  2026-12-31              Describe the port for   Project stakeholders
                          further entries, their
                          UIDs, and what a failed
                          read does; what happens
                          to Chargiertermine when
                          members or hosts are
                          deleted
  2026-12-31              Move the app's times on Project stakeholders
                          screen to the core i18n
                          and clock modules
  2026-12-30              Add Chargiertermine to  Project stakeholders
                          the personal feed
                          through a port; compose
                          Veranstaltungen from
                          both features
  2026-12-30              Point to the calendar   Project stakeholders
                          sync of ADR 046
  2026-12-29              Record the list of next Project stakeholders
                          dates on the website;
                          defer its calendar
  2026-12-29              Call the pages feature  Project stakeholders
                          Website (ADR 023)
  2026-12-24              Point default           Project stakeholders
                          permissions to ADR 047
  2026-12-22              Remove repeating events Project stakeholders
                          from the API and the
                          app; keep their domain
                          model and schema;
                          delete existing series;
                          defer changing dates of
                          a series for this date
                          or all following
  2026-12-22              Manage events on        Project stakeholders
                          Veranstaltungen; drop
                          the management page
  2026-12-22              Change a date of a      Project stakeholders
                          series for this date
                          only or for this and
                          all following, as
                          calendar apps do;
                          exceptions replace
                          skipped and cancelled
                          dates
  2026-12-22              Cancel single dates of  Project stakeholders
                          a series; write them as
                          RECURRENCE-ID copies
  2026-12-22              Store the feed token so  Project stakeholders
                          its address is always
                          shown; show only the
                          personal feed in the
                          settings
  2026-12-22              Name the semesters of   Project stakeholders
                          the shown dates through
                          the semester port
  2026-12-22              Always grant            Project stakeholders
                          events.view; add
                          events.internal.view;
                          grant nothing by
                          default; drop the
                          semester filter; add
                          the app page
  2026-12-22              Show the personal feed  Project stakeholders
                          address only when it is
                          created; store all-day
                          events as dates
  2026-12-22              Send the instance time  Project stakeholders
                          zone with every event;
                          show times in it
  2026-12-22              Store times as UTC      Project stakeholders
                          timestamps; assume
                          Europe/Berlin until the
                          time zone setting
                          exists
  2026-12-22              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
