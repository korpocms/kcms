# Dateiablage

## Problem to Solve

The offices of a Verbindung change every semester, but their files do
not. The Fuchsmajor keeps the Fuxenstunden, the Kassenwart the
Haushalt and receipts, the Bierwart the price lists. Today these files
live in the private cloud folders and mailboxes of whoever held the
office. At the turn of the semester they are handed over by mail, on a
USB stick, or not at all, and the next holder starts from scratch. The
Vorstand shares minutes and contracts the same way and never knows
whether everyone has the latest version.

Shared cloud folders do not solve this: someone has to invite the new
holder and remove the old one by hand, the folder belongs to a private
account that leaves with its owner, and nobody remembers who still has
access. The CMS already knows who holds which office in which semester
and which status each member has (PRD 005). Access to files should
follow that structure instead of individual people.

## Success

Not yet agreed.

## Proposed Solution

The app gets a page "Dateiablage" with directories and files. Access is
granted to directories, never to people: a position such as Fuchsmajor
or a status such as Bursch aktiv may read or write a directory. Whoever
holds the position in the current semester, or has the status, gets
that access; at the turn of the semester it moves to the next holder
without anyone touching the directory. Nothing in the Dateiablage is
public.

Mockup: the "Dateiablage" design canvas, variation A, a list with a
path.

## Solution Details

### Directories belong to offices and statuses

A Verbindung creates top-level directories such as "Fuchsmajor",
"Kassenwart", or "Vorstand" and grants each to the positions and
statuses that use it. The Fuchsmajor writes to "Fuchsmajor", and next
semester's Fuchsmajor finds everything there. The Vorstand positions
share a "Vorstand" directory.

Access can be granted to positions and statuses only. Single members
cannot be given access for now; the server refuses such grants.

### Access is read or write, per directory

- **Lesen** lets the holder see the directory, open its subdirectories,
  and open and download its files.
- **Schreiben** includes reading and lets the holder create
  directories, upload, replace, rename, move, and delete files and
  directories inside it.

Only directories have grants; a file has the access of its directory.
There is no access per file.

### Reading needs access along the whole path

To see a file or a directory, a member needs read access on every
directory from the top-level directory down to it. Access to
"Vorstand › Protokolle" alone is not enough; "Vorstand" must be
readable too. Each directory's grants stand on their own: a
subdirectory does not inherit its parent's grants and cannot widen
them. Moving a file or directory therefore changes who sees it, and
the app shows that change before the move (see below).

A new directory starts with a copy of its parent's grants, so it is
visible to the same people until someone changes it. The side panel
reminds of the path rule: "Wer hier liest, muss auch „<Elternordner>"
lesen dürfen."

### Writers manage what is below their directory

Whoever may write a directory manages everything below it: they create,
upload, rename, move, and delete there, and they set the grants of its
subdirectories. The grants of a directory itself are set by those who
may write its parent, and renaming, moving, or deleting a directory
needs write access on its parent. A Fuchsmajor with write access on
"Fuchsmajor" can thus share "Fuchsmajor › Fuxenstunden" with the Füxe,
but cannot lock the Senior out of "Fuchsmajor".

Top-level directories and their grants are managed only by holders of
"Dateiablage verwalten" (`files.manage`). Administrators and holders of
that permission see and may do everything in the Dateiablage.

### Handover covers the turn of the semester

Position grants follow the positions held in the current semester,
with the handover period of PRD 005: during the weeks around the turn
of the semester, both the outgoing and the incoming holder have access,
so the old Kassenwart can still finish the books while the new one
already starts.

### Everyone who can read a directory sees its access

The "Ordnerinfo" button opens a panel titled with the directory's name
and described as "Ordner in <Elternordner>", or "Ablage" for a
top-level directory. On a wide screen it stands beside the list, which
stays usable; on a narrow screen it lies over the dimmed page:

- **Zugriff:** the positions and statuses with "Lesen" or "Schreiben",
  and "Bearbeiten" for those who may change them.
- **Details:** what the directory holds directly, as far as the member
  may see it, such as "6 Dateien, 2 Ordner · 717 KB", when it was last
  changed and by whom, and when it was created and by whom.
- The close button in its title row closes the panel.

Archived positions keep their grants and are listed as archived; the
picker for new grants does not offer them. A grant whose position or
status no longer exists is shown only to those who may edit the
grants, so they can remove it.

### The page is a list with a path

The page shows the current directory's name as heading, the path above
it, and a table with Name, Geändert, Von, Größe, and a menu per row.
The list can be sorted by each column. The header offers, top right as
on every page, "Ordnerinfo" and, for writers, "Auswählen", "Neuer
Ordner", and "Hochladen".

- **Files**, for writers: "Im Browser öffnen" (only for PDF and
  images), "Herunterladen", "Umbenennen …", "Ersetzen …",
  "Verschieben …", and "Löschen".
- **Directories**, for writers: "Öffnen", "Ordnerinfo",
  "Umbenennen …", "Verschieben …", and "Löschen".
- **Readers** get only opening and downloading, and "Ordnerinfo" for
  directories.

Selecting works as in the photo albums (PRD 013): "Auswählen" turns on
selection mode, in which each row has a checkbox, one checkbox in the
heading selects all, and pressing a row selects it instead of opening
it. "Fertig" in its place ends selection mode and clears the selection.
A bar floats at the bottom of the screen while selecting, with "Noch
nichts ausgewählt" or "N ausgewählt", "Verschieben …", and
"Löschen". Every row of a directory needs the same right, write access
on that directory, so a selection never mixes rows the member may and
may not change.

### A read-only directory says so

In a directory the member may only read, "Auswählen", "Neuer Ordner",
and "Hochladen" are left out, and a hint with a lock says "Nur
Lesezugriff. Hochladen und Ändern ist hier nicht möglich."

### Files are uploaded by dropping them

Several files can be dropped onto the list or picked with "Hochladen"
at once, each with its own progress. The drop zone shows the largest
file the host accepts, such as "max. 64 MB pro Datei", before anything
is uploaded. There is no quota per directory. Holders of
`files.manage` see how much space each top-level directory uses, and
uploads are refused when the server is nearly full.

### An existing name asks before it is replaced

Names are unique per directory regardless of letter case: "Haushalt.xlsx"
and "haushalt.xlsx" cannot both exist, while "Bär" and "Bar" can. Files
and directories share the names of their directory. When an upload or
a move meets an existing name, the app asks "Ersetzen",
"Beide behalten", or "Abbrechen". Keeping both numbers the new one, such
as "Haushalt (2).xlsx".

When several files of one upload meet existing names, the app asks for
one at a time and offers "Für alle weiteren Konflikte übernehmen" to
apply the answer to the rest. A directory is never replaced: for a
directory's name the app offers only "Beide behalten" and "Abbrechen".
"Ersetzen …" in a file's menu picks a file from the computer that
replaces the file under its name.

Replacing overwrites the file in place; the last upload wins. There
are no versions and no warning when two members edit the same file.

Names must work on Windows, macOS, and Linux: they may not contain
`\ / : * ? " < > |` or control characters, start or end with a space,
end with a dot, be `.` or `..`, exceed 255 bytes, or be a reserved
Windows name such as `CON` or `LPT1`, also with an extension.

### Moving shows who gains and loses access

"Verschieben …" picks a target directory, also in another top-level
directory. It needs write access on the source and the target. Before
confirming, the app lists the positions and statuses that will gain or
lose read access through the move, and the names that already exist in
the target. For those names the user chooses "Beide behalten", which
numbers the moved name, or "Ersetzen", which replaces a file of the same
name; a folder is never replaced. A folder cannot be moved into itself
or below itself.

### Deleting is permanent and says how much

"Löschen" asks for confirmation and names what will be deleted,
counting everything below the selected folders, such as "37 Dateien
und 4 Ordner löschen?", and says that deleting is permanent. The folder count includes
the selected folders themselves. There is no trash; deleted files
cannot be restored except from a backup.

### Changes are refused while a backup runs

While a backup is being created (PRD 004), replacing and deleting are
refused with a message to try again later, so the backup stays
consistent. Uploading new files, creating directories, renaming, and
moving stay possible.

### An activity log records what cannot be undone

Holders of `files.manage` see a log of deletions, replacements, moves,
grant changes, and grants removed because a status was deleted, with
who did it, when, and the path. Downloads, uploads, and renames are not
logged. Entries are kept for 12 months by default; holders of
`files.manage` can change how long, from 1 to 120 months, for entries
written from then on.

The log, the retention, and the storage used per top-level directory
with the free space of the server are in a "Dateiablage" section of the
Konfiguration page, shown to holders of `files.manage`. The log is a
table with Zeit, Person, Aktion, Pfad, and Details, newest first, with
"Mehr laden" for older entries.

### A new instance starts empty

Every logged-in account sees "Dateiablage" in the navigation. Without
access to any directory, the page says "Du hast noch keinen Zugriff
auf eine Ablage." Holders of `files.manage` create the first top-level
directory there.

### The Dateiablage opens as a drive

Holders of "Dateiablage als Laufwerk" (`files.webdav`) can open the
Dateiablage in the file manager of their computer or phone, such as
Finder or DAVx5, with the address `/dav/files/` of the instance and a
device password (ADR 046). They see the folders and files they may read
in the app and can open and copy them. Changes are made in the app only.

For these members, "Geräte" in the settings says that their devices can
open the Dateiablage. After "Gerät hinzufügen", the dialog with the
login also shows the address and the steps for Finder, Windows Explorer,
and DAVx⁵, and confirming "Entfernen" says that the device loses the
files too.

The permission is granted to nobody at first and is not part of
"Dateiablage verwalten"; administrators hold it. Every device password
of a holder opens the files, also one that was added for contacts. When
a device is removed or an account is blocked, the drive asks for the
password again instead of appearing empty, so tools that sync folders
keep their copies.

When many large files are being downloaded at once, further downloads
are refused for a moment, so the app stays usable for everyone.

### Missing and hidden look the same

A file or directory the member may not read answers like a missing one
(ADR 039), also for links shared in chats. A link opened while logged
out asks to log in.

## Alternative Solutions Considered

- **Access per file:** rejected; it is hard to see who can read what,
  and offices hand over directories, not single files.
- **Inherited access, where a subdirectory adds to its parent's
  grants:** rejected; a reader could not tell from a directory alone
  who sees it. Copying the parent's grants on creation gives the same
  convenience with grants that stand on their own.
- **Access per member:** postponed; offices and statuses cover the
  agreed cases, and member grants would not move with the office.
- **A trash and versions:** postponed; they double the storage needs
  on shared hosting and add rules for restoring into changed access.

## Scope

- In scope for the first version: directories with grants for
  positions and statuses, uploading several files by drag and drop,
  opening and downloading, renaming, replacing, moving and deleting
  several items at once, sorting, the side panel, the activity log,
  and the usage per top-level directory.
- Added later: reading over WebDAV.
- Out of scope for now:
  - uploading whole folders
  - downloading a directory as ZIP
  - search, which PRD 011 adds for names and paths; the contents of
    files stay out of scope
  - versions
  - a trash
  - quotas
  - access per member
  - writing over WebDAV
  - public links
  - public media for the website, which a separate feature "Media"
    provides (ADR 019)

## Deferred to TDD

- Access model, storage, and data model:
  [ADR 040](../architecture/adr/040_file_sharing_and_directory_access.md).
- Delivery of files under `/content/`:
  [ADR 041](../architecture/adr/041_content_delivery_entry.md).
- Reading over WebDAV:
  [ADR 052](../architecture/adr/052_files_over_webdav.md).
- Groups and grants:
  [ADR 036](../architecture/adr/036_groups_and_object_access.md).
- Semesters and the handover period:
  [PRD 005](005_member_administration.md).
