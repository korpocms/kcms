# ADR 046: Contacts and Calendar Sync

-   **Number:** 046
-   **Status:** Proposed
-   **Date:** 2026-12-23
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [035_logging.md](./035_logging.md);
    [037_typed_failures_instead_of_exceptions.md](./037_typed_failures_instead_of_exceptions.md);
    [038_events_and_calendar_feeds.md](./038_events_and_calendar_feeds.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md);
    [045_performance_measurement.md](./045_performance_measurement.md);
    [052_files_over_webdav.md](./052_files_over_webdav.md)

## Context

Members want the phone numbers and addresses of the other members in
the contacts app of their phone or computer, kept up to date without
exporting files. Contacts apps sync address books with CardDAV
(RFC 6352), an extension of WebDAV. iOS and macOS have a CardDAV client
built in; Android needs an app such as DAVx5.

CardDAV clients send no session cookie. They log in with HTTP Basic on
every request and use the methods `PROPFIND` and `REPORT`, which the
API does not accept (ADR 032).

Calendar apps can subscribe to the feeds of ADR 038. A subscription is
set up apart from the contacts, needs another app on Android, often
passes through the servers of the calendar provider, and ends for all
devices at once when its address is renewed. CalDAV (RFC 4791) is the
sister protocol of CardDAV: the same login, the same requests, and
often the same app.

## Decision Drivers

-   Runs on shared hosting, configured only through `.htaccess`
    (ADR 005).
-   A bulk copy of all contacts is riskier than viewing single profiles,
    so it needs its own permission.
-   Access that ends must also remove the contacts from the devices, as
    far as that is possible.
-   A fault of the server must never delete the contacts or events of a
    device.
-   A device must never show more events than its account may see in the
    app.
-   The account password never leaves the login form.
-   Setup must be possible for members without technical knowledge.

## Considered Options

### Option 1: `sabre/dav`

The WebDAV server library that Nextcloud uses, with its CardDAV and
CalDAV plugins.

**Advantages:**

-   Complete and proven with many clients.

**Disadvantages:**

-   Version 4.7.1 needs `sabre/vobject` ^4, `sabre/xml` ^2, and
    `sabre/uri` ^2. KCMS has versions 5, 4, and 3 of them for the
    calendar feeds (ADR 038), and Composer installs only one version.
-   Most of it, such as writing, locking, and sharing, is not needed and
    would be reachable code that has to be kept switched off.

### Option 2: A small read-only handler of our own

It answers the few requests that contacts and calendar apps send, with
`sabre/xml` for the XML and `sabre/vobject` for the vCards and events.

**Advantages:**

-   Fits the installed libraries.
-   Contains no code that writes.
-   Follows the module boundaries and typed failures of KCMS (ADR 037).

**Disadvantages:**

-   Compatibility with the clients is our own work and needs tests with
    real devices.

## Decision

Adopt option 2.

### Scope

-   Contacts with CardDAV and the calendar of events with CalDAV, both
    read-only and with the same device password.
-   The feeds of ADR 038 stay, for Google Calendar and Outlook, which
    cannot be relied on to sync with CalDAV.
-   No tasks, no invitations, and no free-busy times.
-   Files over WebDAV are decided in ADR 052. They share the entry and
    the device passwords, and differ in how they answer when an access
    has ended.

### The entry

-   `/dav/` is a reserved top-level segment with the front controller
    `public/dav/index.php`.
-   `/.well-known/carddav` and `/.well-known/caldav` redirect there with
    `301` for every method, so apps that know only the host name find it
    (RFC 6764).
-   Requests are served over HTTPS only, except on the developer's own
    machine; plain HTTP answers `403`.
-   No cookie or session is read, so no `Origin` check is needed.
-   `OPTIONS` is answered without a login. Everything else without a
    valid device password answers `401`.
-   `App/Composition` resolves the device password through `Access` to a
    principal. The address book of `Members` and the calendar of `Events`
    answer for that principal.

### Paths

-   `/dav/`: the root, where apps start.
-   `/dav/me/`: the principal of the device.
-   `/dav/books/`: the collection of address books.
-   `/dav/books/members/`: the only address book.
-   `/dav/books/members/<member-id>.vcf`: the card of a member.
-   `/dav/calendars/`: the collection of calendars.
-   `/dav/calendars/events/`: the only calendar.
-   `/dav/calendars/events/<event-id>.ics`: an event.
-   `/dav/calendars/events/chargieren-<id>.ics`: a Chargiertermin.

Only the collections of the requested home are read, so contacts that
cannot be read never break the calendar, nor the other way round.

Writes answer `403`. A filter is met exactly or refused, never ignored,
so an app never mistakes an unfiltered answer for a filtered one:

-   An `addressbook-query` with a filter is refused with the CardDAV
    error `supported-filter`.
-   A `calendar-query` may ask for all events, for the events that
    overlap a time range, or for another component such as `VTODO`,
    which no event has. Any other condition is refused with the CalDAV
    error `supported-filter`, and a malformed one with `valid-filter`.

### Permission and content

-   Every logged-in user may add devices and sync the calendar.
-   The calendar holds exactly the entries of the account's personal feed
    (ADR 038): from one year back onward, public events, internal ones
    with `events.internal.view`, and, with `chargieren.view`, the
    Chargiertermine the account takes part in.
-   The permission `members.contacts.sync` allows the sync of the
    contacts. No other permission implies it, and installation grants it
    to nobody; administrators hold it like every permission (ADR 027).
-   Without this permission the address book is still listed, but empty.
    A hidden one would leave the contacts on the devices of someone who
    loses the permission.
-   The address book holds current members only, also for holders of
    `members.view`.
-   Members without a phone number, e-mail, or address are included.
-   Members cannot opt out.
-   A card holds the name, phone numbers, e-mail, and addresses. It does
    not hold the birthday, the photo, or the Spitzname.

### Device passwords

`Access` holds the device passwords:

-   Each device has its own password: 24 random characters in six
    groups, about 120 bits.
-   Only its SHA-256 hash is stored. The password is shown once.
-   An account has at most 10 active devices.
-   The last use is written at most every 15 minutes.
-   A device password is valid only below `/dav/`. It also opens the files
    of an account that holds `files.webdav` (ADR 052).
-   The setup shows a username, because apps ask for one, but the server
    does not check it.
-   Changing the account password does not revoke the devices.
-   Failed device logins do not count for the login throttle of ADR 030.

### Ending access

Apps keep their copies when a login fails, but are expected to delete
them when the collection is empty:

-   A blocked account gets an empty address book and an empty calendar,
    also without the public events that every visitor sees.
-   A revoked device gets the same for 90 days, then `401`.
-   A lost `members.contacts.sync` empties the address book only, a lost
    `events.internal.view` removes the internal events, and a lost
    `chargieren.view` the Chargiertermine.
-   An unknown password gets `401`.
-   An error answers `500`, and an update pause or an unfinished setup
    `503`. Neither ever looks like an empty collection.

### Setup by QR code

For DAVx5, the app shows a QR code with a `davx5://` link that holds the
address, the username, and the device password. The browser makes the
code itself, and it is shown only together with the password. DAVx5
finds the contacts and the calendar with this one setup. Other apps are
set up by typing the same three values. iOS and macOS need two accounts
with them, one for contacts and one for calendars.

### Versions

-   The `ETag` of a card or an event and the version of its collection
    are hashes of their content, computed on every sync.
-   The bytes of an event depend on the event alone, never on today, so
    no device loads unchanged events again on a later day.
-   There is no table of changes and no `sync-collection` report. Apps
    compare the `ETag`s and load what has changed.

## Rationale

`sabre/dav` cannot be installed next to the libraries KCMS already uses,
and read-only collections need only a small part of it. The parts that
are easy to get wrong, XML, vCards, and iCalendar, still come from
maintained libraries.

An earlier version of this ADR left the calendar to the feeds. CalDAV
adds what they cannot offer:

-   On Android, one setup in DAVx5 brings the contacts and the calendar.
-   Devices fetch the events directly from KCMS, so internal events do
    not pass through the servers of a calendar provider.
-   The access of one lost device can be ended alone. Renewing the
    address of the personal feed ends every subscription of the account.

It costs little, because login, paths, versions, and reports are the
ones of the contacts, and the events are written by the code of the
feeds.

A password per device keeps the account password out of these apps and
lets a member end the access of a lost phone alone. With 120 random bits
it cannot be guessed, so a fast hash is enough and a throttle is not
needed.

An association has few enough members and events to compute the hashes
on every sync. That avoids a table of changes that every change to a
member, an event, a permission, or the shown fields would have to keep
correct.

## Consequences

### Positive Consequences

-   Contacts and events stay up to date on iOS, macOS, and Android
    without exports.
-   Losing the permission empties the address book on the next sync.
-   No new dependency.

### Negative Consequences / Trade-offs

-   Copies in backups, or on devices that never sync again, cannot be
    removed.
-   Android has no true read-only address books. Changes made on a phone
    are never stored in KCMS.
-   Outlook is unsupported until it is tested.
-   iPhones and Macs need two accounts.
-   A device that syncs the calendar and also subscribes to the feed
    shows every event twice. The settings warn about it.
-   Every sync reads all current members or all events of the calendar.

### Neutral Consequences

-   `dav` cannot be the first segment of a page path (ADR 021).
-   Requests are measured under the key `dav`, without a budget
    (ADR 045).

## Implementation Notes

-   **Devices:** the table `access_device` of `Access`. `revoked_at` and
    `expires_at` are NULL while a device is active. Revoking sets both,
    and the expiry job of ADR 033 deletes the row 90 days later. It never
    deletes a row whose `expires_at` is NULL.
-   **Password format:** 24 characters of the 32 digits and lower-case
    letters without `i`, `l`, `o`, and `u`, each from 5 bits of a random
    byte. Dashes, whitespace, and upper case make no difference when it
    is typed. Anything else is unknown without asking the database.
-   **Limit:** adding a device locks the row of the account, so parallel
    requests cannot exceed the 10 devices.
-   **Last use:** when it cannot be written, a warning is logged and the
    sync goes on. The use of a revoked device is not recorded.
-   **Operations:** `v1/access.devices.list`, `.create`, and `.revoke` need
    only a login and act on the caller's own account. The app shows them
    to every logged-in user. The response of `.create` carries
    `Cache-Control: no-store`.
-   **In the browser:** the password lives only in the state of the open
    dialog, neither in the query cache nor in browser storage. The
    address of the QR code is
    `davx5://<username>:<password>@<host>/dav/`, with the username and
    the password percent-encoded.
-   Apache withholds the `Authorization` header from PHP under FastCGI.
    `public/dav/.htaccess` hands it over as a variable of its rewrite
    rule. `CGIPassAuth` is not used: a host that does not allow it in
    `.htaccess` answers every request with `500`.
-   `Request::fromGlobals()` also finds the header with the prefix
    `REDIRECT_`, which Apache adds on an internal redirect, and rebuilds
    it from `PHP_AUTH_USER` and `PHP_AUTH_PW`.
-   The `401` for a request without a password and the `401` for an
    unknown password have different texts. They show whether a host
    passes the header on.
-   **Handler:** `DavServer` in the core module `Dav` speaks the
    protocol: paths, properties, reports, and versions. It knows neither
    contacts nor events; `CollectionType` holds what CardDAV and CalDAV do
    differently. `ContactsCollection` in
    `Features/Members/Presentation/Dav` and `CalendarCollection` in
    `Features/Events/Presentation/Dav`
    (`feature:presentation.dav-entry`, ADR 026) implement its interface
    `DavCollection` and reach their content only through the facade of
    their feature. A collection that cannot be read is a typed failure, never an
    empty list. The XML goes through `sabre/xml`, which was installed for
    `sabre/vobject` already.
-   **`PROPFIND`** needs `Depth: 0` or `1`; `infinity` or no header is
    refused with `propfind-finite-depth`. Requested properties a resource
    does not have are listed with `404`.
-   **`REPORT`** knows `addressbook-multiget` and `addressbook-query` on
    the address book, and `calendar-multiget` and `calendar-query` on the
    calendar. The `Depth` header, a limit, and a requested version or part
    of the `address-data` are ignored: every card is a complete vCard 3.0,
    which its `VERSION` tells. So are parts, `expand`, and limits of the
    `calendar-data`: every event is sent whole, and none repeats, so there
    is nothing to expand (ADR 038).
-   **Time ranges** follow RFC 4791, section 9.9. The end of a range and
    of an event is exclusive, and an event without a duration also matches
    a range that begins with it. An all-day event lasts from midnight to
    midnight in the instance's time zone; the `timezone` of a query is
    ignored. The server compares with the `DavSpan` of an item and never
    reads the iCalendar text.
-   **Filters that are refused:** conditions on properties and alarms,
    `is-not-defined`, several components at once, and `VTIMEZONE`. A
    component that no event has, such as `VTODO`, matches nothing,
    whatever its further conditions, unless they ask for its absence.
-   **`GET`** delivers single cards and events. Collections answer `405`.
-   **Names:** the account, the address book, and the calendar carry the
    name of the association as `displayname`, so apps list them by it.
    Every card carries it as `ORG`, so a search for it finds all members.
    Without a name, the cards have no `ORG`. The nickname is the `NICKNAME`, and
    the name of today's status the `TITLE`, which apps show next to the
    company.
-   **Related names:** a member's Leibbursch and Leibfüchse are Apple's
    `X-ABRELATEDNAMES` with an `X-ABLabel`, which DAVx⁵ reads too. Apps
    link no related name to another card, so it is the other card's full
    name, and only members who are contacts are named. They come through
    App from the Bierfamilie feature, with the caller's own
    `bierfamilie.all.view`; without it the cards have none. A failure to
    read them fails the whole answer.
-   **Profile link:** every card has a `URL` labelled "KCMS" to the
    member's profile in the app, under the first origin of
    `config/instance.php`, never the `Host` of the request. Without an
    origin, the cards have no link.
-   **Photos:** a member's square photo is embedded as `PHOTO`. A photo
    that cannot be read fails the whole answer.
-   **Writes:** every method besides `OPTIONS`, `GET`, `HEAD`, `PROPFIND`,
    and `REPORT` answers `403` with `need-privileges`, whatever the path.
-   **XML input:** a body with a document type or that is not
    well-formed answers `400`, so no entity is ever resolved.
-   **vCard:** the UID is the member ID. The label of an address is free
    text, so it is an `X-ABLabel` next to the address and not a `TYPE`.
    Control characters are removed, because one of them would make the
    XML with all contacts invalid. The card has no `REV`: its bytes depend
    on the contact alone, and so does its `ETag`.
-   **Events:** `EventsFacade::calendar()` shares the window and the
    visibility rule with the feed. It answers an anonymous principal with
    an empty list, because revoked devices and blocked accounts get this
    principal, which holds `events.view`.
-   **Chargiertermine** come through the port of ADR 038 and are items
    like events in every request. Signing up or off changes neither the
    date nor its `SEQUENCE`, only whether the calendar has the item, and so
    its `getctag`; a renamed host changes the title and so the `ETag`. When
    they cannot be read, the calendar answers `500` as for events.
-   **iCalendar:** every event is one `VCALENDAR` with one `VEVENT`, as in
    the feed, and without `METHOD`, which RFC 4791 forbids. Its
    `VTIMEZONE` covers the years of the event; the one of the feed moves
    with today and would change every `ETag`. Control characters are
    removed as in the cards.
-   **Version of a collection:** the property `getctag`, a hash of the IDs
    and `ETag`s of its items. There is no `sync-token`. The version of the
    calendar also changes when an event becomes older than a year and
    leaves it.
-   **Duration:** with 500 members, listing or loading all cards takes
    about 35 ms on a developer's machine. Writing 500 events takes about
    45 ms.
-   `vdirsyncer` 0.21 finds, loads, and updates the contacts. When the
    address book is empty it asks for `--force-delete` before it deletes.

## Security Considerations

-   A device password gives read access to the events its account may see
    and, with `members.contacts.sync`, to the contacts of all current
    members, and with `files.webdav` to the files its account may read
    (ADR 052). It is shown once, stored as a hash, never logged, and
    revocable on its own.
-   The QR code holds the password. It is made in the browser, so no
    other service sees it.
-   The permissions are checked on every request (ADR 027).
-   Neither the `Authorization` header nor the path is logged; the
    request log entry holds only the key `dav` (ADR 045).
-   The handler has no code that writes, so a stolen device password
    cannot change data.

## Open Questions

-   [x] Does the shared host pass the `Authorization` header to PHP? Yes:
    on 2026-12-23 a `PROPFIND` with a login reached PHP on the shared
    host of the demo.
-   [ ] Do the contacts apps delete their contacts when the address book
    is empty?
-   [ ] Do the calendar apps of iOS, macOS, and Android (through DAVx5)
    find the calendar, and do they delete their events when it is empty?
    The requests in the tests are modelled on these apps, not captured.

## References

-   [RFC 6352: CardDAV](https://www.rfc-editor.org/rfc/rfc6352)
-   [RFC 4791: CalDAV](https://www.rfc-editor.org/rfc/rfc4791)
-   [RFC 4918: WebDAV](https://www.rfc-editor.org/rfc/rfc4918)
-   [RFC 6764: Locating CalDAV and CardDAV Services](https://www.rfc-editor.org/rfc/rfc6764)
-   [RFC 7617: The Basic HTTP Authentication Scheme](https://www.rfc-editor.org/rfc/rfc7617)
-   [sabre/dav](https://sabre.io/dav/)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Refer to ADR 052 for    Project stakeholders
                          files over WebDAV
  2026-12-31              Add the own             Project stakeholders
                          Chargiertermine to the
                          calendar
  2026-12-30              Sync the calendar with  Project stakeholders
                          CalDAV; offer devices
                          to every logged-in user
  2026-12-30              Move the protocol into  Project stakeholders
                          the core module Dav
  2026-12-27              Link every card to the  Project stakeholders
                          profile
  2026-12-27              Leibbursch and          Project stakeholders
                          Leibfüchse as related
                          names
  2026-12-27              Nickname and status on  Project stakeholders
                          every card
  2026-12-26              Give every card the     Project stakeholders
                          association as company
  2026-12-26              Embed photos; no        Project stakeholders
                          groups by status
  2026-12-26              Name the account and    Project stakeholders
                          the address book after
                          the association
  2026-12-24              Describe the handler    Project stakeholders
                          of the address book
  2026-12-24              Describe the devices;   Project stakeholders
                          confirm the header on
                          the shared host
  2026-12-23              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
