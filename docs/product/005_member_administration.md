# Member Administration

## Problem to Solve

A student association keeps track of its members, the status of each
member over the years, its semesters, and the offices members hold in
each semester. Who may do what in the CMS follows from this structure:
office holders of the current semester and members of certain statuses
need different rights. Without this data in the CMS, rights have to be
maintained by hand per account, and they drift from the association's
real structure.

## Success

Administrators can maintain members, statuses, semesters, and positions
in the CMS, and the rights of a logged-in member follow from the status
and the offices of the current semester without per-account changes.

## Proposed Solution

The CMS keeps members, membership statuses with their history,
semesters, positions, and which member holds which position in which
semester. Statuses and positions carry permissions. A user's rights are
those of the administrator flag, the always-granted permissions, the
current status of the linked member, and the positions the member holds
in the current semester, with a handover period around the turn of the
semester.

## Solution Details

### Members are people, accounts are logins

A member is a person of the association. An account is a login. An
account may be linked to at most one member, and a member to at most one
account. Only administrators may use the CMS without a member, such as
an external webmaster. Every other active account belongs to a member:
removing its link, deleting its member, taking administration from it,
or unblocking it without a member is refused. A blocked account may
lose its member, since it cannot log in.

Those who manage members link an account to a member on the member's
details page in the management area, choosing among the accounts not
linked to another member, or remove the link. Doing so also needs the
right to manage accounts.

For now a member has a first name and a last name. Further data, such
as contact details, follows later.

### A member's status has a history

Statuses are configured by administrators, for example Fux, Bursch
aktiv, Bursch inaktiv, Alter Herr, Damenflor, and Verkehrsgast. Each has
a display name, a sort order, and permissions.

Every status change of a member is recorded with the date it takes
effect. The same status can occur several times, for example when a
member switches between aktiv and inaktiv. The current status is the
latest change that has taken effect, so a change can be entered in
advance. The date a member first reached a status, such as becoming
Bursch, follows from the history; the first change is the day the
member joined.

Every member has a status. Creating a member asks for the first status
and the day it takes effect, and the only status change of a member
cannot be removed, only corrected. Members created before this rule
without any status change got the first status in the configured order
from the day they were recorded, or a new status "Unbekannt" if none
existed. "Ohne Status" still shows members whose first status lies in
the future.

### Leaving and death are days, not statuses

Leaving and death are not statuses. Those who manage members record the
day a member left and the day they died on the member's details page;
either can be empty, and rejoining is not modelled. The status history
stays as it is, so a deceased Alter Herr is still listed as Alter Herr,
and statuses can still be changed afterwards.

From the day a member left or died, they no longer count as a member,
whatever their status: their status no longer grants permissions, and
they appear in neither birthdays nor the timeline. Earlier installations
that recorded "Ausgetreten" and "Verstorben" as statuses are migrated:
the day of the first such change becomes the day left or died, and those
changes and statuses are removed.

### Birthdays

Every logged-in user sees the birthdays of the members on the start page,
with the age they turn. A filter shows only the round birthdays ("Runde
Geburtstage", the default: every tenth from 30 to 50, every fifth from
50 to 80, every one from 80 on) or every birthday ("Alle Geburtstage").
Who was born on 29 February has the birthday on 28 February in other
years.

### Semesterjubiläen

Every logged-in user sees on the start page the members who complete a
round number of semesters, the fifth and every tenth (5., 10., 20.,
30., …), in the current semester or in the next one, if it is already
recorded; no other semesters. The count starts with the semester of the day the
member joined, the day of the first status change, which counts as the
first semester even when the member joined in its middle, and includes
the semester shown. Only recorded semesters count. Who joined before
the first recorded semester also gets the semesters before it, assumed
to last six months each, counted back from its start. Members who left
or died are left out, like for birthdays; for the next semester, so is
a member who leaves or dies by its first day.

### Semesters are entered by hand and follow each other

A semester has a display name, a sort order, and a start date. It
lasts until the next semester starts, so semesters never overlap and
leave no gap: there is always exactly one current semester once the
first one has started. No two semesters start on the same day. The
management area shows the end as the day before the next start; the
newest semester has no end yet. There is no end date to enter.

The start dates are the hard boundaries: on any day, exactly one
semester is current, and everything that shows the current semester,
such as the badges of the current Chargen and Ämter, uses it.

### Office holders hand over around the turn of the semester

Outgoing and incoming office holders need to work together for a few
weeks: the old Kassenwart closes the books while the new one starts.
The rights of positions therefore follow soft boundaries, widened by a
handover period of by default 4 weeks (28 days): a position held in a
semester grants its rights from the semester's start minus the
handover period until the next semester's start plus the handover
period. The newest semester
has no soft end. During the handover, both holders have the
permissions and the file access (PRD 009) of the position. Statuses
are not affected.

The handover period is one setting for the instance, between 0 and 90
days, in a section "Semester" of the page Konfiguration. Whoever may
manage semesters changes it.

### Positions are held per semester

Positions are configured by administrators with a display name, a sort
order, and permissions. A position is either a Charge or an Amt:
Chargen, such as Senior (x) or Fuchsmajor (FM), are discharged by the
Convent and their abbreviations are written behind their holders'
names; Ämter, such as Fotowart, are not. The form has a "Charge"
checkbox: ticked, it shows the "Kürzel" field, which must be filled;
unticked, the field is hidden and saving removes the Kürzel. The app
calls the positions "Funktionen" and their holders "Funktionsträger".
In each semester any number of members can
hold a position, and a member can hold any number of positions. The
permissions of a position apply only in the semester in which it is
held, widened by the handover period.

### Positions no longer in use are archived

A position that has been held cannot be deleted, so the history of
past semesters stays complete. A position the association no longer
uses, such as a former "Datenbankwart", is archived instead: next to
"Duplizieren" the selected position offers "Archivieren", and
"Wiederherstellen" brings it back unchanged at the end of the order.
Archiving is always allowed, also while someone holds the position.

An archived position can no longer be assigned in any semester or
edited: neither its details nor its "Zusätzliche Rechte" offer
"Bearbeiten", and the server rejects a new assignment and any change of
its name, Charge, Kürzel, or permissions. Everything that exists stays as it is: its holders in past,
current, and future semesters remain listed and can still be removed,
they keep its permissions in the semester they hold it, a Charge can
still be discharged, and its Kürzel is still written behind its
holders' names. The list of positions hides archived ones
unless its filter menu shows them ("Archivierte"); they then
follow the active ones, sorted by name, and take no part in the sort
order.

### The Convent discharges Chargen

Each Charge held in a semester is open until the Convent decides, then
discharged ("dechargiert") or not discharged; an Amt never is. The
semester's list of Funktionsträger shows the Chargen and the Ämter as
two sections, Chargen first. Every Charge shows "Dechargierung offen",
"Dechargiert" or "Nicht dechargiert". The menu of an open Charge offers
"Dechargieren" and "Nicht dechargieren", that of a decided one
"Entscheidung zurücknehmen", which makes it open again. This needs the
permission "Chargen dechargieren", which can be granted like any other,
for example to the Senior or to an Amt "Dechargierungskommission"
whose holders then discharge while they hold it. It covers every
semester. Nobody discharges their own Charge, whatever their
permissions. Managing semesters does not include it: discharging is a
Convent decision, granted on its own.

### Rights are ticked on statuses and positions

When an administrator selects a position or a status, its details show
a section "Zusätzliche Rechte" with the permissions it grants, listed
like the permissions on the user page. A short text says that holders
get them in addition to the rights of their status and their other
positions. "Bearbeiten" opens the list of every
permission it can grant, grouped by area, such as Mitglieder, Semester,
or Registrierung, to tick what it allows. Each entry has a short name
and a sentence saying what it allows. Ticking "Registrierungsanträge bearbeiten" on
"Fuchsmajor" lets whoever holds that position in the current semester
handle registration requests; at the turn of the semester the rights
move with the position to its next holder, and both hold them during
the handover period. A status grants its
permissions to every member who currently has it.

"Duplizieren" next to the button that creates a new position or status
copies the selected one: a popup asks only for the name, filled with
the original's name followed by "(Kopie)", and saving creates the copy
with the original's other values and the same permissions. An administrator who
sets up a "Kassenwart" like the "Fuchsmajor" thus only renames the copy
instead of ticking every permission again. Whoever may not change
permissions gets the copy without them.

Some permissions include others: whoever may edit an area may also see
it. Ticking "KV-Daten bearbeiten" shows "KV-Daten ansehen" as ticked and
greyed out, with a note that it is included. Data about one's own member
has permissions of its own, such as "Eigene KV-Daten bearbeiten": a
status can grant it to every Bursch and Alter Herr while a Fuchs does
not even see his KV section. Whoever may see or edit members may also
see or edit the data other features keep about them, such as KV
numbers, in the management area.

Permissions that control accounts, the installation, or rights
themselves are not in the list: only administrators hold them. Only
administrators can change what a position or a status grants. The user
administration shows each account's resulting permissions.

### A management area in the app

The app has a management area with a list each for members,
semesters, and positions. A record picked in a list opens in a panel
beside it (over it on a narrow screen): members show their status
history; semesters show who holds which position.

The navigation splits it by how often each part changes. "Verwaltung"
holds what is maintained every semester: Mitglieder, Semester with their
Funktionsträger, Termine, and Registrierungen. "Konfiguration" holds what
is set up once and seldom changed: Mitgliedsstatus, Funktionen,
Verbindlichkeiten, Benutzerkonten, and "Allgemein" with the settings of the
installation. Only the holders of a Funktion change each semester, so
they stay with the semester; the Funktionen themselves are
configuration. "System" holds what keeps the installation itself running:
Protokoll, Zustand, and Updates.

The navigation shows only the pages a user may work with. Someone who
cannot change members does not see Mitglieder, and someone who cannot
manage accounts does not see Benutzerkonten. When none of the pages of
"Verwaltung", "Konfiguration", or "System" is left, the whole entry is
hidden. Hiding an entry is a convenience, not protection: the server
still checks every permission.

A "Filter" button with a filter icon above each list opens a menu that
narrows or sorts the list. KCMS is also used by older members, so the
button always shows its text, never the icon alone. A section that
decides which entries show is a list of checkboxes, any number of them
checked, but never none; there is no "Alle" option. "Alle auswählen"
beside its title checks every option. Pointing at an option, or moving
the keyboard focus to it, shows a "nur" button at its end that keeps
only this option. A section that decides how the list
shows its entries, such as the grouping or the order, has one choice.
Each section has a default; while sections differ from it, the button
is tinted and says how many, such as "Filter (2)", without changing
its width, and "Filter zurücksetzen" goes back to the defaults. The filters are kept only while
the page is open. The lists offer:

- Mitglieder: by status, including "Ohne Status", all by default, and
  sorted by name or by status. The filter sits next to the search in
  one bar; a status picked from the suggestions or typed out, such as
  `status:Fux` or `status:keiner`, shows as a tag in the search, and
  the address keeps it. An order other than by name shows as a tag
  too, and typing "sort" or "Status" suggests the orders.
- Status: those that count as membership and the others, both by
  default.
- Semester: the running and upcoming ones and the past ones, both by
  default, newest or oldest first.
- Funktionen: Chargen and Ämter, both by default, and active and
  archived ones, only active ones by default.
- Benutzerkonten: by standing: active, administrators, without a password
  yet, and blocked, all by default.

A list whose order can be changed by dragging, such as statuses and
positions, can only be reordered while its filter is at the defaults.

### Everyone sees the people of the association in a grid

Outside the management area, "Personen" shows the people of the
association as cards in a grid: a picture, the name linking to the
profile, and below it the status when the grid is not grouped. Until
members can upload pictures, the card shows their initials. The card
of the signed-in member carries the badge "Du" on its picture. Every
logged-in user sees the page and the profiles of those who have not
left or died; those who left or died, and their profiles, need the
permission to view members.

The filter shows any of these groups, with how many each:

- Mitglieder, the default: those who have neither left nor died.
- Ausgetreten and Verstorben, with the day on each card; only with the
  permission to view members.

It also shows the people of any of their statuses, all by default.

It groups by status in the order of the statuses, or not at all, and
sorts by last name, first name, or the day the person joined, earliest
first.

The search and the filter sit in a bar under the header that stays in
view while scrolling; Cmd+F or Strg+F jumps to the search. On an empty
field the search suggests a few statuses under "Filtern nach Status";
while the user types, it suggests the matching statuses. A changed filter shows as a tag in the search,
such as "Status: Fux": a press on it changes the filter, its × removes
it. A status picked from the suggestions or typed out, such as
`status:Fux`, becomes such a tag once a space, Enter, or leaving the
field completes it; a status filter the menu cannot show, such as
`-status:Fux`, is a tag with that text. Below the bar a line says how
many people the page shows and, with a search, offers the global
search; when nobody matches while a filter applies, it offers to reset
the filter. The address keeps the whole query, so Back and links keep
the status.

Pressing a person opens their profile in a panel beside the grid, which
stays usable, so the next person is one press away; on a narrow screen
the panel lies over the grid. Its expand button opens the full profile
page, which has a "‹ Personen" back button. A profile the user may not
see answers like a missing one, so nobody learns whether the person
exists (ADR 021): logged in, "Seite nicht gefunden" with a "Personen"
button back to the grid; not logged in, the same page with the note that it may be
visible only to members and an "Anmelden" button that returns to the
profile after the login.

### Members see their profile with sections of other features

Every member has a profile page. A logged-in member reaches their own
profile through "Mein Profil", others through "Personen".

At the top, a header shows the member's photo, or the initials without
one, the name, the Spitzname, the status, and every Charge or Amt held in
the current semester as badges, named without the semester. A badge
"Administrator" marks a member whose account administers the CMS.
Buttons write an e-mail and call.
"Teilen" in the header's top right corner shares the contact as a vCard
3.0 file with name, Spitzname, birthday, e-mail, phone numbers,
addresses, and photo: phones open their share sheet, from which iOS and
Android save the contact; browsers without file sharing download the
file, which macOS and Windows import. "‹ Personen" above the header
leads back to the grid; the own profile, reached through "Mein Profil",
has none.

Below follow the member's own sections:

- **Vita:** free text in Markdown. The page renders headings, lists,
  numbered lists, quotes, bold, italic, and links to http, https, and
  mailto addresses; HTML stays text. Studium and Beruf go here for now.
  A visual editor follows later.
- **Persönliches:** Spitzname, birth date, and birthplace.
- **Kontakt:** the member's own e-mail, mobile, and landline numbers,
  independent of the login. The panel refuses a malformed e-mail address
  and phone numbers with other characters than digits, spaces, and
  + ( ) / . -, or with fewer than 5 or more than 15 digits.
- **Adressen:** up to four, each with a free description such as
  Heimatanschrift, Semesteranschrift, Postadresse, or Zweitwohnsitz. Each
  address is stored in the parts that geocoders such as Photon,
  OpenCage, Mapbox, and Google return: supplement, street, house number,
  postcode, city, region, country by its German name, and coordinates, which stay
  empty until a geocoder fills them.
- **Werdegang:** the member's path as a timeline with icons, oldest
  first: the statuses, the Chargen and Ämter, and steps that other
  features contribute, such as getting a Leibfux. Each step names its
  source. A filter shows any of the sources; by default all show.

Then the sections of other features follow, always in full width: the
Bierfamilie, the memberships in other associations
([PRD 017](017_affiliations.md)), the Kartellverband, and the
Notfallkontakte. Each checks its own permissions; a section the caller
may not see is left out (ADR 039).

Every section the caller may change shows "Bearbeiten", which opens a
side panel with its fields; all editing in KCMS uses side panels. The
person and the Verwaltung open the same panel. Saving changes only that
section. Changing the own profile data and photo needs "Eigenes Profil
bearbeiten" (members.own.manage), anyone else's "Mitglieder bearbeiten";
administrators decide which statuses and positions hold them. Names and
status stay with the Verwaltung.

After choosing a photo, the member cuts a square from it: a fixed square
shows the cut, with the rest of the photo grey and shaded around it; they
drag the photo under it, zoom with the slider, its buttons, two fingers,
or the mouse wheel, or use the arrow keys and plus and minus. "Foto
ändern" opens the current photo the same way, cut in the middle, so the
member can change only the cut. "Speichern" uploads both: the
original photo shrunk in the browser to at most 800 pixels on its longest
side, and the square at most 400 pixels wide. Lists and small pictures,
such as the Personen grid, the profile header, and the vCard, show the
square; pressing the picture in the profile header opens the original
photo. A photo saved before squares existed stands in for its own square.
The server accepts JPEG, PNG, and WebP up to 700 KB and 4000 pixels on
each side, checked by the file's content, refuses a square that is not
square, and stores both in persistent storage as ADR 019 names stored
files: `core/members/photos/<ab>/<cd>/<member ID>`, the square with the
suffix `-square`. Photos stored flat in `members/photos/` before are
still shown and removed with the member's next photo. Deleting a member
deletes both. Whoever may see the profile
sees the photo.

The Kartellverband section lets a member enter their optional KV number.

### The start page shows what is coming and what is left to do

The start page opens on its overview, "Überblick". A switch "Überblick
/ Zeitstrahl" in the header changes to the timeline of the semester,
kept in the address as `?ansicht=zeitstrahl`. The overview shows cards
of equal height:

- **Nächste Termine:** the coming events, with the member's own
  Chargiertermine among them
  ([PRD 016](016_chargieren.md#the-start-page-shows-the-own-chargiertermine)).
- **Zu erledigen:** the open tasks of the signed-in member.
- **Geburtstage:** the coming birthdays. A filter button, the same as on
  the lists, chooses between "Runde Geburtstage", the default, and
  "Alle Geburtstage", kept in the address as `?geburtstage=alle`.
- **Semesterjubiläen:** members who reach a round number of semesters,
  the 5th and every 10th, in two sections: the current and the next semester.
- **Neue Fotos:** the newest photos.

Each card shows its first four entries. "Alle anzeigen" opens the
Veranstaltungen or Fotos page; the other cards, which have no page of
their own, show it only when they have more entries, and open a panel
with the full list. A card with nothing to show is left out, except
"Nächste Termine" and "Geburtstage", which say so. A card whose data
could not be loaded says so in place.

An entry opens its record in a panel over the overview, the same panel
as on the record's own page: an event as on the Veranstaltungen page,
without the actions that change it; a Chargiertermin as on the same
page, with the button to sign off; a person of the birthdays or the
jubilees with their profile, as on the Personen page; and the semester
of a Chargen task, as in the semester management, where Chargen are
entered and discharged and the task's count changes in place. Only one
panel is open at a time, kept in the address as `?veranstaltung=`,
`?chargiertermin=`, `?person=`, or `?semester=`, so the back button
closes it. Each panel grows into the record's page. A semester opened
from the overview leads back to it: its back button reads "‹ Übersicht",
opened from the management it reads "‹ Semester".

"Zu erledigen" lists only what is still open; each task disappears once
it is done. Every task has an icon that tells what it is, and a count,
such as the open registrations, stands in a circle at the end of its
row. The member's own tasks, each derived from the data alone:

- **Adresse im Profil eintragen:** the profile has no address.
- **Foto im Profil hochladen:** the profile has no photo.
- **Telefonnummer im Profil eintragen:** neither a mobile nor a landline
  number.
- **Leibbursch im Profil eintragen:** no Leibbursch is recorded
  (Bierfamilie feature).
- **Adresse bestätigen / E-Mail-Adresse bestätigen:** an address or the
  e-mail address was last confirmed a year ago or longer. The task
  shows the address itself, street, postcode and city, so it is never
  confirmed unseen.

Tasks by permission, each only for those who may act on it:

- **Registrierungen freigeben:** open registration requests, for those
  who decide on them.
- **Chargen eintragen:** the current or the next semester has no
  Chargen, for those who manage semesters.
- **Chargen dechargieren:** Chargen of the previous semester the Convent
  has not decided on yet, for those who may discharge them.
- **Veranstaltungen ohne Fotos:** events that have begun and have no
  photos, for those who manage all photos; it opens the upload panel.
  Uploaders see the card on the Fotos page instead (PRD 013).
- **Update installieren / Update fehlgeschlagen:** an update of KCMS
  waits for an administrator or failed, with its version, for those who
  manage updates; it opens the Updates page
  ([PRD 003](003_software_and_plugin_updates.md#administrators-see-the-state-of-updates-in-one-place)).

Each address and the e-mail address keep the day they were last
confirmed. Changing one counts as confirming it; an unchanged one keeps
its day when the profile is saved. Confirming only sets the day to
today. Data that was never confirmed, such as data from before
confirmations existed, counts from the day the member was recorded.
Only members who may change their own profile, or set their own
Leibbursch, get the tasks of that data, so the statuses that grant
these rights decide who is asked; which statuses expect a Leibbursch is
not configured separately.

### Devices sync contacts and the calendar

Every logged-in user can have the events they may see in the calendar
app of their phone or computer, as described in
[PRD 007](007_events.md#devices-sync-the-calendar).

Members with the permission "Kontakte synchronisieren" can have the
contacts of the association in the contacts app of their phone or
computer. The contacts stay up to date there and can only be read:
changes made on a device never reach KCMS. The permission is granted on
statuses and positions like any other, no other permission includes it,
and nobody but administrators has it at first, since a copy of all
contacts is riskier than viewing single profiles.

The address book holds every current member, also those without a phone
number, e-mail, or address. Those who left or died are not in it. Each
contact has the name, phone numbers, e-mail, and addresses, but neither
birthday nor photo. Members cannot opt out.

The settings show a section "Geräte" to every logged-in user. It lists
their devices with the name, the day each was added, and its last use, or
"Noch nicht verwendet". "Gerät hinzufügen" asks for a name and then shows
the server, the username, and a Gerätepasswort, each with a button to
copy it, and how to set up an iPhone, a Mac, or an Android phone. The
Gerätepasswort is shown only this once and is good for nothing but this
sync and, for those who may, opening the Dateiablage as a drive
(PRD 009). An account has at most 10 devices.

One Gerätepasswort serves both the calendar and the contacts. The texts
of the section and the steps for the contacts mention contacts only to
those who hold the permission. On an iPhone or a Mac, contacts and
calendar are two separate accounts, set up with the same server,
username, and Gerätepasswort; the steps say so.

Android needs the app DAVx⁵. It is set up by scanning a QR code, or
with "In DAVx⁵ öffnen" on the phone itself, and the user picks there
what to sync. The QR code contains the Gerätepasswort.

"Entfernen" ends the access of one device, such as a lost phone, after a
confirmation. The contacts and events are removed from the device at its
next sync, and likewise from all devices of someone whose account is
blocked. Someone who loses the permission loses only the contacts; the
calendar stays. Copies in backups, and on devices that never sync again,
remain. Changing the password of the account does not end the access of
the devices.

### The Bierfamilie records Leibbursch and Leibfüchse

The Bierfamilie is a feature of its own. A member has at most one
Leibbursch, with the day the relation began, and any number of
Leibfüchse. Only the Leibbursch is recorded: a member's Leibfüchse are
the members who have recorded them as Leibbursch. The person may set
their own Leibbursch, the Verwaltung anyone's; nobody sets Leibfüchse
directly. A Leibbursch is a member in KCMS, never the member themself
nor one of their Leibfüchse, however far down.
Setting a new Leibbursch replaces the old one; no history of earlier
Leibbursch relations is kept.
A recorded Leibbursch or Leibfux stays named after leaving or dying;
only those who may see former members can choose one as Leibbursch.
The Bierfamilie adds "Leibfux von …" and "Leibbursch von …" to the
Werdegang. Its permissions, granted by administrators, are viewing and
changing the own and everyone's Bierfamilie.

### Notfallkontakte are a feature of their own

Each member can record up to 20 emergency contacts with name,
phone, e-mail, and a comment. They have their own table and their own
permissions: the person always sees and edits their own; others need
"Notfallkontakte ansehen" or "Notfallkontakte bearbeiten".

### The management area edits a member as a data record

Besides the profile, the management area has a details page for each
member. It shows the member as a data record: the names, the status
history, and the fields that other features keep about members, grouped
by feature, all in one place for those who manage members. Features
describe their fields, such as the KV number as an optional text field;
the page shows and saves them the same way for every feature. Whether a
field must be filled is decided by the feature only for its own data,
not as a rule for all members. The memberships in other associations
(PRD 017) are more than fields, so their section from the profile follows
below, for those who may see them.

## Alternative Solutions Considered

-   **Roles assigned per account.** Rejected: they duplicate the
    association's structure and drift from it.
-   **Permissions stored by each feature that defines groups.**
    Rejected: semesters and members would each need the same storage
    and dialog, and every feature would have to know permissions. The
    rights are stored in one place for every kind of group instead.
-   **A status stored only on the member.** Rejected: the dates of
    reaching each status matter, and changes are entered in advance.
-   **Profile sections described by a schema and drawn by the members
    feature.** Rejected for now: every section could only show what the
    schema covers. Each feature draws its own section with shared
    design-system parts instead.

## Scope

-   In scope: members with names, statuses with history and
    permissions, semesters, positions with permissions, archiving of
    positions, their assignment per semester, and syncing contacts and
    the calendar to devices, read-only.
-   Later step, once the member administration is approved: popups in
    the design system, the member details page in the management area,
    the profile page with an edit popup per section, "My profile",
    and the Kartellverband section.
-   Out of scope for now: contact data, applications (a later step),
    file and calendar access per group (ADR 036), and automatic creation
    of semesters.

## Deferred to TDD

-   Feature cut, permission sources, and groups:
    [ADR 027](../architecture/adr/027_identity_and_permissions.md) and
    [ADR 036](../architecture/adr/036_groups_and_object_access.md).
-   Sync to devices and device passwords:
    [ADR 046](../architecture/adr/046_contacts_sync.md).
