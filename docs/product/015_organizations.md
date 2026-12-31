# Korporationen

## Problem to Solve

A Verbindung deals with many others: it visits their Stiftungsfeste,
sends Chargen to Kommerse, works with the Ortszirkel and Ortskartelle of
its town, and descends from a mother Verbindung. Whoever needs an
address, a phone number, or the spokesperson of an Ortszirkel today
looks it up on websites, in the Verband's yearbook, or asks around.

The previous version of the product kept a table of Verbindungen and
imported all Verbindungen of the Kartellverband from another
installation of the product. Its Chargierkalender (PRD 016) picked the
host of each date from that table. The table also drew the colours of
each Verbindung as a band.

## Success

Not yet agreed.

## Proposed Solution

A register "Korporationen" holds Verbindungen, Ortszirkel,
Ortskartelle, and the own Verbindung as one kind of entry, an
organization. Each organization has a name, a type such as "KStV" or
"Ortszirkel", its city, contact details, its history, and optionally
its colours, which KCMS draws as a band and writes as text. Whoever
manages the register adds organizations by hand or imports them from a
file. Three permissions decide who sees the register, who sees its
contact details, and who manages it.

## Solution Details

### One kind of entry for Verbindungen, Ortszirkel, and Ortskartelle

Every entry is an organization. Its type is free text, such as "KStV",
"AV", "KAV", "Ortszirkel", or "Ortskartell", because the types differ
between Dachverbände. There is no separate kind of entry for Ortszirkel or
Ortskartelle; fields that only fit Verbindungen, such as colours or a
Wahlspruch, stay empty for them.

An organization has:

- a name, required, such as "Askania-Burgundia";
- a Kürzel, such as "Ask-Bg";
- a type;
- a Dachverband, such as KV, ÖKV, CV, or UV, and its number in that
  Dachverband;
- a city, required, which tells apart organizations of the same name;
- an address with a Zusatz, which often names the spokesperson of an
  Ortszirkel ("c/o …");
- a phone number and an e-mail address;
- a founding date, of which only the year is required, shown as
  "06.12.1853", "12.1853", or "1853";
- a website and a Wahlspruch;
- a Farbenstrophe, a Bundeslied, and a Fuchsenstrophe;
- its colours (see below);
- a status: aktiv, vertagt, aufgelöst, or fusioniert;
- for a merged organization, the organization it merged into;
- a mother organization.

The page of an organization links to its mother, to the organization it
merged into, and lists its daughters and the organizations merged into
it. Those who may see the memberships of every member also see which own
members belong to it
([PRD 017](017_affiliations.md#the-organizations-page-lists-the-own-members)).

### The own Verbindung is in the register

The own Verbindung is an ordinary entry, added by hand or by an import
like every other, so it can serve as a mother organization. Nothing
marks it as the own one until a feature needs that.

### Colours are drawn as a band and written as text

Colours are optional; Ortszirkel and Ortskartelle usually have none.
When an organization has colours, they consist of:

- two to four stripes, from top to bottom;
- optionally a Grund;
- optionally a Perkussion, whose colour at the bottom may differ from
  its colour at the top.

The band follows the proportions of the colour template of the German
Wikipedia ("Farben Studentenverbindung"), as in its list of the
Verbindungen in Hannover:

- The band is always equally high, 27 units without its Perkussion.
- Without a Grund, the stripes share it evenly, from top to bottom.
- With a Grund, a narrow strip of the Grund shows at the top and the
  bottom edge, 4 units with two stripes and 2 units with three or four,
  and the stripes share the rest evenly. "Grün-Schwarz auf weißem Grund
  mit silberner Perkussion" is drawn silver 1, white 4, green 9.5,
  black 9.5, white 4, silver 1.
- The Perkussion is a line of 1 unit at the very top and the very bottom
  of the band, outside the Grund, each in its own colour.

The text is generated from the same colours. Two stripes are joined
with a hyphen, more are separated by commas; the Grund and the
Perkussion follow as inflected adjectives:

- "Grün-Schwarz auf weißem Grund mit silberner Perkussion"
- "Grün, Weiß, Gold mit goldener Perkussion"
- "Schwarz, Rot, Gold auf rotem Grund mit goldener Perkussion"
- "Blau, Weiß, Gold mit goldener Perkussion oben und blauer unten"

Fuchsenfarben and Mützenfarben are not recorded.

### Colours come from a palette that can be extended

Colours are picked from a palette. Each colour has a name, such as
"Weinrot", other spellings that mean the same colour, such as "weiss"
for "weiß", the adjective it forms, such as "golden" for "Gold" or
"silbern" for "Silber", and the colour used to draw it. Some colours,
such as Rosa, Orange, and Lila, do not change as adjectives.

KCMS ships the palette of the previous version of the product, with its
drawing colours reviewed: colours of different names get different
drawing colours, and each drawing colour matches its name. Whoever
manages the register adds colours and changes their drawing colours. A
colour that an organization uses cannot be deleted.

### Three permissions

- **Korporationen sehen** shows the register and every
  organization's page without its contact details.
- **Kontaktdaten von Korporationen sehen** adds the address
  with its Zusatz, the phone number, and the e-mail address.
- **Korporationen verwalten** includes both and allows adding,
  changing, importing, and deleting organizations and changing the
  palette.

No account holds them by default; administrators grant them through
statuses, positions, or the Standardrechte (PRD 012).

### Organizations are managed in the register

The register has two places, as people do with "Personen" and
"Mitglieder":

- **Korporationsverzeichnis**, in the main menu, for everyone who may
  see the register: the organizations grouped by town, each with its
  band, type, and name, leading to the organization's page.
- **Korporationen**, under "Verwaltung", for whoever manages the
  register: the list where organizations are added, changed, imported,
  and deleted, and where the palette is kept.

Neither belongs under "Konfiguration", which defines the structure of
the own Verbindung, such as its statuses and positions; the register is
data that KCMS shows within that structure.

The list in "Verwaltung" shows every organization with its band, type,
name, and city, and can be searched and filtered by type, Dachverband,
and status. The type stands right before the name, so an entry reads
"KStV Askania-Burgundia" or "Ortszirkel Kleeblatt", while the list is
still sorted by the name. A selected organization opens beside the list,
as members do in "Mitglieder"; whoever manages the register adds,
changes, and deletes organizations from there. An organization that other entries refer to, such as a
Chargiertermin's host, a daughter, an organization merged into it, or a
member's membership (PRD 017), cannot be deleted; its status records that
it no longer exists.

### Organizations are imported from a file

Whoever manages the register imports organizations from a file in a
documented KCMS format. Before anything is saved, the import shows which
organizations it adds, which it changes, and which stay unchanged. It
never deletes an organization. An organization imported earlier from
the same source is recognized and updated, also when its name changed.
A field that the file fills replaces the stored value, also one that was
corrected by hand; a field that the file leaves empty never clears a
stored value.
An organization that no file brought, such as the own Verbindung added
by hand, is taken over by an import that brings an organization of the
same name and city. The file then replaces all of its fields, also
clearing those the file leaves empty, and the import warns about it
before anything is saved. From then on it counts as imported from that
file's source.
A colour that the palette does not know is added to the palette without
a drawing colour, and the import names it, so it can be filled in.

Ready-made files, such as all Verbindungen of the Kartellverband, are
provided for download later.

## Alternative Solutions Considered

-   **A table of Verbindungen only:** Ortszirkel and Ortskartelle would
    need a table of their own or invented entries. Dropped: one kind of
    entry with a free type covers all of them.
-   **A fixed list of types:** dropped; the types differ between
    Dachverbände.
-   **Leaving out lyrics, phone numbers, and the Zusatz:** dropped; they
    are needed to reach an Ortszirkel, and what a ready-made file
    contains is decided when it is distributed, not when it is stored.
-   **A live import from another installation:** the previous version of
    the product fetched the list from another installation of the
    product. Dropped: it breaks whenever that installation changes, and
    a file works for every Dachverband.
-   **The name "Verbindungen & Zirkel":** dropped; a Zirkel usually
    means the monogram of a Verbindung. "Korporationen" is the umbrella
    term members already use, even though an Ortszirkel or Ortskartell
    is strictly a union of Korporationen.
-   **Colours as free text:** dropped; neither the band nor the
    generated text would work.
-   **Unknown colours drawn as black:** what the previous version did.
    Dropped; the import names them instead.

## Scope

-   The register with the fields above, colours with
    their palette, three permissions, and the import from a file.
-   Not included: Fuchsenfarben and Mützenfarben, contact persons as
    members of KCMS, and ready-made import files.
-   Memberships of the own members in other organizations are a feature of
    their own ([PRD 017](017_affiliations.md)).

## Deferred to TDD

-   The feature, its tables, and its permissions follow the existing
    structure:
    [ADR 001](../architecture/adr/001_application_architecture.md) and
    [ADR 027](../architecture/adr/027_identity_and_permissions.md).
    Other features refer to organizations by ID and get their names
    through `App`.
-   The import format: a versioned schema in the repository, written
    with the import, as the OpenAPI spec is for the API.
-   Converting the list of the previous version of the product into the
    import format, including its status flags and incomplete founding
    dates.
