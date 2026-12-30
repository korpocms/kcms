# ADR 046: Contacts Sync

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
    [045_performance_measurement.md](./045_performance_measurement.md)

## Context

Members want the phone numbers and addresses of the other members in
the contacts app of their phone or computer, kept up to date without
exporting files. Contacts apps sync address books with CardDAV
(RFC 6352), an extension of WebDAV. iOS and macOS have a CardDAV client
built in; Android needs an app such as DAVx5.

CardDAV clients send no session cookie. They log in with HTTP Basic on
every request and use the methods `PROPFIND` and `REPORT`, which the
API does not accept (ADR 032).

Calendars were considered at the same time. Calendar apps already
subscribe to the feeds of ADR 038, so CalDAV would add nothing.

## Decision Drivers

-   Runs on shared hosting, configured only through `.htaccess`
    (ADR 005).
-   A bulk copy of all contacts is riskier than viewing single profiles,
    so it needs its own permission.
-   Access that ends must also remove the contacts from the devices, as
    far as that is possible.
-   A fault of the server must never delete the contacts of a device.
-   The account password never leaves the login form.
-   Setup must be possible for members without technical knowledge.

## Considered Options

### Option 1: `sabre/dav`

The WebDAV server library that Nextcloud uses, with its CardDAV plugin.

**Advantages:**

-   Complete and proven with many clients.

**Disadvantages:**

-   Version 4.7.1 needs `sabre/vobject` ^4, `sabre/xml` ^2, and
    `sabre/uri` ^2. KCMS has versions 5, 4, and 3 of them for the
    calendar feeds (ADR 038), and Composer installs only one version.
-   Most of it, such as writing, locking, and sharing, is not needed and
    would be reachable code that has to be kept switched off.

### Option 2: A small read-only handler of our own

It answers the few requests a contacts app sends, with `sabre/xml` for
the XML and `sabre/vobject` for the vCards.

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

-   Contacts only, and read-only.
-   No CalDAV: the feeds of ADR 038 cover calendars.
-   No access to files over WebDAV.

### The entry

-   `/dav/` is a reserved top-level segment with the front controller
    `public/dav/index.php`.
-   `/.well-known/carddav` redirects there with `301` for every method,
    so apps that know only the host name find it (RFC 6764).
-   Requests are served over HTTPS only, except on the developer's own
    machine; plain HTTP answers `403`.
-   No cookie or session is read, so no `Origin` check is needed.
-   `OPTIONS` is answered without a login. Everything else without a
    valid device password answers `401`.
-   `App/Composition` resolves the device password through `Access` to a
    principal, and the address book of `Members` answers for that
    principal.

### Paths

-   `/dav/`: the root, where apps start.
-   `/dav/me/`: the principal of the device.
-   `/dav/books/`: the collection of address books.
-   `/dav/books/members/`: the only address book.
-   `/dav/books/members/<member-id>.vcf`: the card of a member.

Writes answer `403`. An `addressbook-query` with a filter is refused
with the CardDAV error `supported-filter`, so an app never mistakes an
unfiltered answer for a filtered one.

### Permission and content

-   The permission `members.contacts.sync` allows the sync. No other
    permission implies it, and installation grants it to nobody;
    administrators hold it like every permission (ADR 027).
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
-   A device password is valid only below `/dav/`.
-   The setup shows a username, because apps ask for one, but the server
    does not check it.
-   Changing the account password does not revoke the devices.
-   Failed device logins do not count for the login throttle of ADR 030.

### Ending access

Apps keep their contacts when a login fails, but are expected to delete
them when the address book is empty:

-   A blocked account or a lost permission gets an empty address book.
-   A revoked device gets an empty address book for 90 days, then `401`.
-   An unknown password gets `401`.
-   An error answers `500`, and an update pause or an unfinished setup
    `503`. Neither ever looks like an empty address book.

### Setup by QR code

For DAVx5, the app shows a QR code with a `davx5://` link that holds the
address, the username, and the device password. The browser makes the
code itself, and it is shown only together with the password. Other
apps are set up by typing the same three values.

### Versions

-   The `ETag` of a card and the version of the address book are hashes
    of their content, computed on every sync.
-   There is no table of changes and no `sync-collection` report. Apps
    compare the `ETag`s and load the changed cards.

## Rationale

`sabre/dav` cannot be installed next to the libraries KCMS already uses,
and a read-only address book needs only a small part of it. The parts
that are easy to get wrong, XML and vCards, still come from maintained libraries.

A password per device keeps the account password out of contacts apps and
lets a member end the access of a lost phone alone. With 120 random bits
it cannot be guessed, so a fast hash is enough and a throttle is not
needed.

An association has few enough members to compute the hashes on every
sync. That avoids a table of changes that every change to a member, a
permission, or the shown fields would have to keep correct.

## Consequences

### Positive Consequences

-   Contacts stay up to date on iOS, macOS, and Android without exports.
-   Losing the permission empties the address book on the next sync.
-   No new dependency.

### Negative Consequences / Trade-offs

-   Copies in backups, or on devices that never sync again, cannot be
    removed.
-   Android has no true read-only address books. Changes made on a phone
    are never stored in KCMS.
-   Outlook is unsupported until it is tested.
-   Every sync reads all current members.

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
    to holders of `members.contacts.sync`. The response of `.create`
    carries `Cache-Control: no-store`.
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
    protocol: paths, properties, reports, and versions. It knows no
    contacts. `ContactsCollection` in `Features/Members/Presentation/Dav`
    (`feature:presentation.dav-entry`, ADR 026) implements its interface
    `DavCollection` and reaches the contacts only through the Members
    facade. A collection that cannot be read is a typed failure, never an
    empty list. The XML goes through `sabre/xml`, which was installed for
    `sabre/vobject` already.
-   **`PROPFIND`** needs `Depth: 0` or `1`; `infinity` or no header is
    refused with `propfind-finite-depth`. Requested properties a resource
    does not have are listed with `404`.
-   **`REPORT`** knows `addressbook-multiget` and `addressbook-query`, on
    the address book only. The `Depth` header, a limit, and a requested
    version or part of the `address-data` are ignored: every card is a
    complete vCard 3.0, which its `VERSION` tells.
-   **`GET`** delivers single cards. Collections answer `405`.
-   **Names:** the account and the address book carry the name of the
    association as `displayname`, so apps list them by it. Every card
    carries it as `ORG`, so a search for it finds all members. Without
    a name, the cards have no `ORG`. The nickname is the `NICKNAME`, and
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
-   **Version of the address book:** the property `getctag`, a hash of the
    member IDs and `ETag`s. There is no `sync-token`.
-   **Duration:** with 500 members, listing or loading all cards takes
    about 35 ms on a developer's machine.
-   `vdirsyncer` 0.21 finds, loads, and updates the contacts. When the
    address book is empty it asks for `--force-delete` before it deletes.

## Security Considerations

-   A device password gives read access to the contacts of all current
    members. It is shown once, stored as a hash, never logged, and
    revocable on its own.
-   The QR code holds the password. It is made in the browser, so no
    other service sees it.
-   The permission is checked on every request (ADR 027).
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

## References

-   [RFC 6352: CardDAV](https://www.rfc-editor.org/rfc/rfc6352)
-   [RFC 4918: WebDAV](https://www.rfc-editor.org/rfc/rfc4918)
-   [RFC 6764: Locating CalDAV and CardDAV Services](https://www.rfc-editor.org/rfc/rfc6764)
-   [RFC 7617: The Basic HTTP Authentication Scheme](https://www.rfc-editor.org/rfc/rfc7617)
-   [sabre/dav](https://sabre.io/dav/)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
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
