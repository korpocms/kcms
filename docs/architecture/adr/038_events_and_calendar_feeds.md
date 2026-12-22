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
    [030_session_and_login.md](./030_session_and_login.md)

## Context

PRD 007 introduces events: internal or public, optionally repeating,
cancellable, and shown in the app, on the website, and in calendar apps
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
-   Weekly events must keep their local time across daylight saving.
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
    grants nothing; a later site setting will grant default permissions
    to logged-in users who have not left or died.
-   The feature decides visibility from the principal it receives; the
    API, the feeds, and the event source of the pages feature (ADR 023)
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
    repetition (frequency, interval, end date); series ID; sequence;
    creation and change times. The series ID is the ID of the first
    part of a series that was split (see Repetitions), and the event's
    own ID otherwise.
-   **`events_exception`:** one date of a series that departs from it,
    identified by the event and the day the series gives it, its
    original day. It is either removed, or kept with any of: its own
    start and end, title, location name, address, dress code,
    description, and a cancellation time. A field that is not set
    follows the series, so a later change of the series still reaches
    it. Visibility, Verbindlichkeit, and the all-day flag always follow
    the series. This table replaces `events_skip` and
    `events_cancelled_date`; a migration moves their rows.
-   **`events_obligation`:** name, Kürzel, and order. A Verbindlichkeit
    in use cannot be deleted.
-   **`events_feed_token`:** an account reference, the account's feed
    token, and its creation time; one per account.
-   **Time zone:** start and end are stored as UTC timestamps, like all
    other times in KCMS. Everything that turns them into dates and times
    of day, such as display, the month grid, and the expansion of
    repetitions, uses the instance's time zone. Repetitions expand in
    that time zone, so a weekly event at 20:00 stays at 20:00 in summer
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

-   Daily, weekly, or monthly; every n units; until a date. These map
    one to one to `RRULE`.
-   Repetitions are expanded per requested date range with
    `sabre/vobject`, exceptions included. An occurrence is identified by
    its event and its original day, which stays the same when the date
    moves. It carries its actual start and end and whether it moved.

### Changing dates of a series

Dates of a series are changed the way Apple Calendar, Google Calendar,
and Outlook change them, and the way iCalendar stores it (RFC 5545,
`RECURRENCE-ID` and `RANGE=THISANDFUTURE`). Every change to a date of a
series names one of two scopes:

-   **This date only:** writes an exception for the date. Editing sets
    its own fields, which may move it to another day or time, also
    outside the series' range. Cancelling sets its cancellation time.
    Deleting removes it; a removed date can be restored. Resetting a
    date deletes its exception, so it follows the series again.
-   **This date and all following:** splits the series. The first part
    ends the day before the date; a new event with a new ID and slug and
    the same series ID starts on the date with the changed fields and
    the remaining repetition. Exceptions on and after the date move to
    the new part when its repetition still gives their original day,
    otherwise they are dropped. Deleting with this scope only ends the
    first part. On the first date of a part, this scope changes or
    deletes the whole part instead of splitting it.

A single event has no scope. A change of a whole part keeps the
exceptions whose original day the changed repetition still gives and
drops the others; a date whose own start was set keeps it. Duplicating
copies one part without its exceptions. The parts of a series are
listed as one series in the app, and the page of each part
shows the next dates of all its parts. The details of a series list
its changed and removed dates.

### Cancellation and changes

-   `cancelled_at` marks a cancelled event or part; clearing it takes
    the cancellation back. A cancelled date of a series is an exception
    with a cancellation time. Cancelling is an action with a scope like
    every other change, not a field of the edit form. There is no
    tentative state.
-   Every change, of a part or of one of its dates, increments the
    part's `sequence`, which the feeds write as `SEQUENCE` on the series
    and on each of its exceptions, so calendar apps replace their copy.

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
-   A removed date is an `EXDATE`. A changed or cancelled date is a
    `VEVENT` with the series' `UID`, its original start as
    `RECURRENCE-ID`, and its fields, which follow the series where the
    exception sets none. A cancelled date gets the same marks as a
    cancelled event.
-   The parts of a split series are separate series in the feed. Calendar
    apps show them like a series that was split in the app itself;
    `RELATED-TO` is not written because the common apps ignore it.
-   Feeds are served over HTTPS, except in local development, and with
    `Cache-Control: private`.

### Times on screen

The display rule of PRD 007, full hour as "20 Uhr s.t." and a quarter
past as "20 Uhr c.t.", applies to start times on screen only. It exists
once in PHP for the website and once in TypeScript for the app, both
tested against the same table of cases. Feeds and stored data use the
exact time.

### The page "Veranstaltungen"

-   Until the pages feature exists, the page lives in the app at
    `/app/events`, with an event's page at `/app/events/<slug>`. It
    loads occurrences, the expanded dates of all visible events, for a
    date range, and the event page by its slug; an event the viewer may
    not see answers like a missing one (ADR 039). The list and the month
    grid open on the current month and load further months in both
    directions as the user scrolls, with the same rules as the website
    below.
-   On the website the same page will live at `/events` and
    `/events/<slug>`; the app's links then move there.

### The website's list and calendar

-   The event calendar block of the pages feature renders a list and a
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

`sabre/vobject` removes the error-prone part, escaping, time zones, and
repetition, from both the feeds and the website, which therefore show
the same occurrences. Resolving the principal on every feed request
keeps subscriptions in step with permissions. UTC timestamps keep the
stored data independent of any time zone, and expanding repetitions in
the instance's time zone keeps them stable across daylight saving. Server-rendered months keep the
calendar readable without JavaScript, and appending months is enough
for the number of events a Verbindung has.

Changing dates of a series with the two scopes of the calendar apps
keeps a model members already know, and it maps one to one to
iCalendar, so subscribed calendars show exactly what the app shows. The
earlier rule, skipping a changed date and creating it anew, lost the
date's link to its series: later changes of the series missed it, and
restoring the date showed it twice.

## Consequences

### Positive Consequences

-   One visibility rule for app, website, and feeds.
-   Calendar apps receive correct escaping, time zones, and repetitions.
-   The website's calendar works without JavaScript and for search
    engines.

### Negative Consequences / Trade-offs

-   A new dependency and a new reserved path segment.
-   A split series consists of several events with their own pages;
    the series ID holds them together only inside KCMS.
-   Exceptions and splits make changes to a series harder to follow;
    the details of a series list its changed and removed dates.
-   Changes reach subscribed calendars only on their next refresh, which
    Google Calendar may delay by a day.

### Neutral Consequences

-   The website's list and calendar wait for the pages feature and core
    `Rendering`; the app's page and the feeds do not.

## Implementation Notes

-   Add `sabre/vobject` through Composer and declare any PHP extensions
    it requires in `composer.json`.
-   Read the instance time zone from one place, for now a constant
    `Europe/Berlin`; a later system setting replaces it. Changing the
    setting moves the time of day of existing repetitions.
-   Index `events_event` by start so a month or a feed range is one
    range query; repeating events are selected by their start and end
    date of repetition.
-   Generate the API from the spec as for other features (ADR 029).
-   One operation per action on a date, each with the event, the
    original day, and the scope: change, cancel or take back, delete,
    restore, and reset. They replace `v1/events.skips.set` and
    `v1/events.cancellations.set`.
-   Build it in steps: exceptions for this date only, then this date
    and all following, then opening single dates on "Veranstaltungen".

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

-   [ ] Where does the site setting with default permissions for
    logged-in users live?
-   [ ] Where does the instance time zone setting live, and who may
    change it?
-   [ ] How do Google Calendar and Outlook display cancelled events?
    Test on a staging instance once the feeds exist.
-   [ ] Do Google Calendar and Outlook show moved dates (`RECURRENCE-ID`
    with another day) correctly? Test with the feeds.

## References

-   [RFC 5545: iCalendar](https://www.rfc-editor.org/rfc/rfc5545)
-   [sabre/vobject](https://sabre.io/vobject/)
-   docs/product/007_events.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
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
