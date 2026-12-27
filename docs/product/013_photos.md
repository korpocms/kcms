# Fotos

## Problem to Solve

Members take photos at every Kneipe, Stiftungsfest, and Ausflug, and
want to see them again, often years later: "the photos of the
Weihnachtskneipe five years ago". Today the photos are scattered over
private phones, messenger groups, and cloud folders that leave with
their owner. In the previous system, someone first had to create a
gallery for an event by hand before anyone could upload, so most
events never got one.

The photos belong to the Verbindung, not to whoever took them, and
they are internal unless someone decides that a photo may be shown
publicly.

## Success

Not yet agreed.

## Proposed Solution

The app gets a page "Fotos". Every photo belongs to exactly one event;
there are no galleries to create. The page lists every event that has
photos, newest first, and each event has an album with its photos.
Photos are uploaded into an album, several at once. Each photo has a
Sichtbarkeit, "Intern" by default or "Öffentlich", the same words as
events use.

This first iteration covers the page "Fotos" only. Public photos are
marked, but not yet shown anywhere outside the app.

Mockup: the "KCMS calendar mockup" canvas, page Fotos.

## Solution Details

### Every photo belongs to an event

A photo is uploaded into the album of an event, and only there. The
first photo of an event creates its album; when its last photo is
deleted, the album disappears from the page. Deleting an event deletes
its photos.

### "Fotos" lists the albums

The page "Fotos" lists every event that has photos and that the user
may see, newest first, as cards with a cover of up to three of its
photos, one large and two small, the number of photos on the cover, the
title, and the date, grouped by semester with the newest
semester first; events before the first recorded semester come last,
under "Vor dem ersten Semester". A semester without albums still shows
its heading, with "Keine Fotos in diesem Semester." The albums load one
semester at a time as the page scrolls, so the newest show at once even
in a library of many years; the line with the number of events appears
once every semester has loaded.

Events without photos are not listed for viewers. For a user who may
upload, each semester with events that have begun and have no photos
starts with one card of the same shape: a plus and "Fotos hinzufügen"
where the cover would be, and below it how many events have no photos
yet, such as "4 Veranstaltungen ohne Fotos". A semester with albums
whose events all have photos keeps the card with "Alle Veranstaltungen
haben Fotos", so no semester seems to lack it. Pressing it opens the
upload panel with that semester, the search, and "Ohne Fotos" chosen,
the same panel as "Fotos hochladen". Many events, such as a Convent, never get photos, so
one card per semester invites uploads without burying the albums.
"Alle Fotos verwalten" includes uploading. The start page's task
"Veranstaltungen ohne Fotos" is only for those who manage all photos,
unlike this card, which every uploader sees.

Below the header a bar stays in view while the page scrolls, the same
search and filter bar as on every list (ADR 049). Its search finds an
event by its title or date, so a photo from five years ago is two words
away, and emphasises the matched words in the titles; Cmd+F, or Strg+F
outside Apple systems, jumps to it, and on a computer with a mouse the
field shows that shortcut while it waits. On an empty field it
suggests the semesters; while the user types, it suggests matching
semesters. The suggestions stand under a heading that says what a pick
does, "Filtern nach Semester", never the query's shorthand. A chosen
suggestion, or a filter typed out such as `semester:"WS 2026/27"`,
becomes a tag in the field, such as "Semester: WS 2026/27": pressing
the tag changes it, × removes it. Events are not a filter: each has
one album, so typing its title finds it, and every event of that
title. A search by words looks through every semester at once. The filter next to the search offers the semesters and
"Gruppieren" by semester or not at all; whether an event has photos is
chosen only in the upload panel. Below the bar a line says how
many events match; when none does while a filter applies, it offers to
reset the filter. The address keeps the search and the filters, so Back
and a shared link show the same albums.

### An album shows the photos of one event

An album shows the event's title and date and its photos by the time
they were taken. The bar below the header says how many photos the
filter shows, such as "12 von 48 Fotos", and shows the filters that
apply as tags. The filter, as everywhere in KCMS, shows Intern and
Öffentlich, both checked by default. Once more than one person uploaded
photos to the album, it also shows "Hochgeladen von" with each of them,
"Von mir" first, all checked by default, and groups by person too. It
groups by Sichtbarkeit or not at all; grouped by Sichtbarkeit is the
default. Photos are internal unless made public, so only public photos
carry a badge for their Sichtbarkeit: a globe with "öffentlich". The
user's own photos carry a badge with a person and "von mir".
Choosing a photo marks it and opens "Infos zum Foto" in a panel beside
the album, over it on a narrow screen: the photo, "Foto 2 von 11", its
Sichtbarkeit, the event, when it was taken and uploaded and by whom,
"Herunterladen", and "Öffentlich machen" or "Intern machen" for those
who may. The panel's expand button, or a press on the photo in it,
opens the photo large, with the same badges. Buttons at the
top right, each with a hint, step to the previous and next photo,
download it, open the info sidebar, and close the view. The file name
is not shown. The info button, an "i" as in Apple and Google Photos,
opens a sidebar, collapsed by default, with the event, when the photo
was taken if that is known, the day it was uploaded, and who uploaded
it.

### Photos are uploaded into an album

Photos are uploaded only through "Fotos hochladen" on the page "Fotos"
and "Hochladen" in an album; an album takes no dropped files. Both open
the same side panel, so uploading works the same from everywhere: it shows the
event as a card, which a press anywhere opens to change, and asks for
the photos, several at once, also from the photo library of a phone:
through "Fotos auswählen", or by dragging them anywhere onto the panel,
which then shows that it takes them. The chosen photos show as small previews, each with an × that removes
it, before anything is sent. A press on the card opens the choice of the
event as a second panel on top: a search, with the cursor in it, that
finds events by their title, date, and semester, with a filter by
semester and by "Mit Fotos" and "Ohne Fotos", and lists the latest
past events while empty; a press on one chooses it and shows the upload
panel again. The choice's × and Escape close only the choice and keep the event
before; a click next to the panels closes both. Without an
event, such as from the page "Fotos", the panel opens with that choice
already on top. Nothing is uploaded until
"Hochladen" in the panel, which is enabled once an event and photos are
chosen. The panel starts with what its page already knows: from an
album, that album's event; from the page "Fotos", the same search and
semesters, and from a card of events without photos, "Ohne Fotos". "Hochladen" closes
the panel at once, and the upload runs on while the user keeps looking
or moves to another page. A small card in the corner of every page says
how it stands, such as "Lädt hoch: 2 von 6"; a press on it opens a side
panel with each photo and how it stands, which only its × closes. While
photos upload, the card cannot be closed. Once all are uploaded, it says
so with a link to the album in its panel and closes by itself after 5
seconds, but not while the pointer or the focus is on it; when a photo
failed, it says how many and stays until the user closes it.

Photos are made smaller in the browser before they are sent, to at most
3000 pixels on the longer side, so uploads are fast also on a phone. The
server removes all metadata, such as the place a photo was taken.
JPEG, PNG, WebP, and, where the browser can read them, HEIC photos are
accepted. New photos are always internal.

### Photos are changed and deleted together

An album shows its photos without checkboxes, since most visitors come
to look at them; pressing a photo opens its panel. Its header offers, top
right as on every page, "Auswählen", also disabled while the album is
empty, and "Hochladen" for those who may upload. Everyone who may see
an album can select photos: "Auswählen" turns on selection mode, in which every photo has a
checkbox and pressing a photo selects or deselects it instead of
opening it. In its place the header then offers "Alle auswählen", for
every photo the filter shows, and "Fertig", which ends selection mode
and clears the selection. As in most photo and file apps, a bar floats
at the bottom of the screen while selecting, also below a short album,
so its actions stay in reach however far down the selected photos are. Until a photo
is selected, it says "Noch kein Foto ausgewählt"; then it shows how
many are selected and what can be done with them: "Herunterladen"
saves their originals as one ZIP file, at most 150 at a time;
"Öffentlich machen" and "Intern machen" appear for those who may change
the Sichtbarkeit, each only when it would change a selected photo; and
"Löschen" for those who may delete photos. Someone who may
delete only their own photos and selects photos of others sees
"Löschen" disabled, with the reason next to it: "3
ausgewählte Fotos sind nicht von dir. Löschen kannst du nur deine
eigenen." Nothing is deleted halfway. Photos the filter hides leave the
selection, so the filter "Von mir" with "Alle auswählen" selects exactly
the own photos. Deleting asks first: "3
Fotos löschen? Das Löschen ist endgültig und kann nicht rückgängig
gemacht werden." The buttons say only "Löschen"; the question says
that it is permanent.

### Keyboard and phone

The photos of an album are one stop of the Tab key: the arrow keys,
Home, and End move between them, and Enter opens one large; in
selection mode Space or Enter selects it. In the large view the arrow keys step through the photos
and Escape closes it. On a phone the checkbox of a photo is as large as
a finger needs, a swipe sideways steps through the photos in the large
view, and the album offers "Hochladen" without the hint to drag files,
which a phone cannot do.

### Four permissions

-   "Fotos ansehen" (`photos.view`): the page, every album, every
    photo.
-   "Eigene Fotos verwalten" (`photos.own.manage`): upload, and delete
    the photos one uploaded oneself.
-   "Alle Fotos verwalten" (`photos.all.manage`): upload, and delete
    every photo.
-   "Sichtbarkeit ändern" (`photos.visibility.manage`): make any photo
    internal or public, without uploading or deleting.

Nobody holds them by default; administrators grant them through
statuses, positions, or the Standardrechte (PRD 012). An album only
shows to those who may also see its event (PRD 007).

## Alternative Solutions Considered

-   **Galleries created by hand:** the previous system; most events
    never got one.
-   **Photos on the page of the event and in the calendar:** later, as
    public photos on the event page; uploading stays in "Fotos" so
    there is one way to do it.
-   **Sections within an event, such as Festkommers and Ball:** dropped
    for now; most events are one occasion.
-   **"Visible to everyone logged in":** there is no such shortcut; the
    permission "Fotos ansehen" decides.
-   **Keeping the original files:** about four times the space, and
    large phone photos exceed what PHP can process on shared hosting.

## Scope

-   The page "Fotos", albums, uploading, Sichtbarkeit, deleting, the
    large view, and the four permissions.
-   Not included: public photos on the event page or the website,
    captions, people in photos, photos without an event, and storage
    limits.

## Deferred to TDD

-   The feature, its table, storage, and delivery:
    [ADR 048](../architecture/adr/048_photos.md).
