# Suche

## Problem to Solve

An association's data grows over generations. A Verbindung keeps
hundreds of members, current and former, semesters back to its
founding, the Chargen and Ämter of each semester, and, with the
Dateiablage (PRD 009), the files of every office. The people who look
something up are rarely the ones who entered it.

Today KCMS answers only questions that follow its pages:

- **Finding a member** means opening the member list and scrolling or
  filtering by status. A member remembered by their Biername, or with
  a name spelled differently than remembered, is hard to find.
- **Finding who held a Charge** means opening semesters one by one.
  "Who was Senior in WS 2025/26" takes a few clicks; "every Senior
  before 1900" or "every Charge of this member" has no answer short of
  opening every semester. The member profile lists a member's own
  positions, but nothing lists the holders of a position across
  semesters.
- **Finding a file** means knowing its folder. Whoever looks for last
  year's Getränkerechnung has to guess which office filed it and click
  through folders; PRD 009 left search out of its first
  version.

Each page has its own filters, such as status for members and period
for semesters, but they cannot be combined with text, shared as a link,
or used across pages. Users need one way to ask "where is X" from
anywhere in the app, and a way to narrow down the list they are looking
at with the same words.

## Success

- `omnisearch.query` answers within 300 ms for 95% of requests
  (ADR 045).
- Every example in the research note
  [Omni Search Queries](../research/omni-search-queries.md) returns its
  expected result in the tests.
- After one semester, the hourly request counts of ADR 045 show that
  the search is used.

KCMS does not track what people search for, so success is not measured
by individual searches.

## Proposed Solution

A global search in the app shell, like Spotlight, finds members,
semesters, Chargen and Ämter, and files and folders from anywhere in
the app. The member list, the semester list, the file explorer, and a
new table of all Chargen and Ämter each have a search field that
searches only what that view shows.

Both use one query language modelled on the GitHub search: free text,
a type that says what to find, and filters, each in English and
German. Typing a few words is enough; keywords sharpen a query but are
rarely required, because the search infers what it can. The filter and
sort controls of a view only write this query, and the query is part
of the URL.

Every search covers only what the caller may see. Results that are
hidden by permissions look exactly like no results.

The full set of agreed example queries, with their parsed meaning and
expected results, is in the research note
[Omni Search Queries](../research/omni-search-queries.md).

## Solution Details

### Search finds four kinds of results

- **Mitglieder:** members, current, former, and deceased.
- **Semester.**
- **Chargen und Ämter:** who held which position in which semester.
- **Dateien und Ordner** in the Dateiablage.

A member found by name also brings up to three of their Chargen and
Ämter as related results. A Charge or Amt opens its semester, a member
their page, a file or folder the folder it lies in, or the folder
itself.

### Global search shows the best matches of every kind

The global search opens from the app shell. Opened without a query, it
shows no results, only help for writing one: the type keywords and the
filters as chips, which insert themselves into the query when chosen,
and an example such as `charge:Senior semester:"WS 2025/26"`. It shows
no recent searches and no recently opened items. While the user types,
it shows:

- the single best match of all kinds on top,
- below it up to 5 results per kind, kinds ordered by their best
  match,
- with a single type in the query, up to 10 results of that kind.

The list fits on one screen without scrolling. Each kind has an "Alle
anzeigen" link that opens the view of that kind with the same query:

| Kind | "Alle anzeigen" opens |
|---|---|
| Mitglieder | the member list, or the people page for users who may not open the member list |
| Semester | the semester list |
| Chargen und Ämter | the new table of Chargen und Ämter |
| Dateien und Ordner | the file explorer |

On a computer, a search field sits in the sidebar of the shell,
between the name of the association and the navigation, and shows its
shortcut. Choosing it opens the global search over the current page.
`⌘K` on a Mac and `Strg+K` elsewhere open it from anywhere, and so does
`/` while no text field has the focus. On a phone, and in any window
too narrow for the sidebar, the search field sits at the top of the
menu instead, above the navigation, and opens the global search over
the whole screen; the shortcuts still work while the menu is closed.

### A table lists every Charge and Amt

A new view lists every assignment with semester, position, member, and
for a Charge whether it is discharged, not discharged or still open,
newest semester first, with
paging. Its search field searches only Chargen and Ämter, so the
history of one position is the query `charge:Senior`. The view needs
`semesters.view`, like the semester page that shows the same
assignments, and lies at `/app/semesters/chargen`. For now it has no
navigation entry and is reachable only from the search.

The search and the filter of this table, as of the semester list, sit
in one bar; Cmd+F or Strg+F jumps to the search. In the table a
discharged filter shows as a tag in the search, such as "Dechargiert:
Ja": a press on it changes the filter, its × removes it. The search
suggests the answers under "Filtern nach Dechargiert", on an empty
field and while the user types. Below the bar a line says how many rows
the table shows. When nothing matches, in the table or the semester
list, that line says so and, while a filter applies, offers to reset
it.

### Words match without exact spelling

Every word typed must match somewhere in a result, in any order, as the
start of a word, ignoring case and accents: `domenik web` finds Domenik
Weber, and `Getranke` finds `Getränkerechnung.pdf`. What words match
depends on the kind:

| Kind | Words match |
|---|---|
| Mitglieder | first and last name, Biername |
| Semester | name |
| Chargen und Ämter | member name, position name and Kürzel, semester name |
| Dateien und Ordner | name, and the names of the folders on its path |

- A file whose own name matches ranks above one that matches only
  through its folders.
- A hyphen inside a word is a word boundary: `Lüdenscheidt` finds
  Müller-Lüdenscheidt.
- For semesters, in the semester list, in Chargen und Ämter, and in
  the `semester:` filter, common semester spellings find each other:
  `WiSe`, `Winter`, and `Wintersemester` find `WS`, `SoSe` finds `SS`,
  and `17/18` finds `2017/2018`. `Winter 18` finds both WS 2017/18 and
  WS 2018/19, and `2018` also finds WS 2017/18.
- Text in quotes is a phrase and matches only these words in this
  order.

When exact matching finds nothing, the search offers guesses that
tolerate typos, such as Domenik Weber for `Domnik Webr`. Members are also found
by how their name sounds, so `Mayer` finds Meier, Maier, and Meyer.
Phrases are never guessed. A search that finds anything exactly shows
no guesses, so a list never mixes certain and uncertain results.

- A guess underlines the guessed part with a dotted line instead of the
  tint of a match.
- A list that shows guesses says once above its results: "Ähnlich
  geschrieben oder gesprochen".

### A type says what to find, filters narrow it down

`typ:` sets the kind of result. Every other keyword is a filter. Each
keyword exists in English and German; autocomplete and help show both.

| Type (English / German) | Finds |
|---|---|
| `type:member` / `typ:mitglied` | members |
| `type:semester` / `typ:semester` | semesters |
| `type:position` / `typ:position` | Chargen and Ämter |
| `type:charge` / `typ:charge` | Chargen |
| `type:office` / `typ:amt` | Ämter |
| `type:file` / `typ:datei` | files and folders |

| Filter (English / German) | Kinds | Narrows to |
|---|---|---|
| `status:` | members | members with that current status; `status:keiner` for none |
| `member:` / `mitglied:` | Chargen und Ämter | those of the member |
| `semester:` | Chargen und Ämter | those of the semester |
| `position:`, `charge:`, `office:` / `amt:` | Chargen und Ämter | those of the position; a Kürzel matches exactly, ignoring case |
| `discharged:` / `dechargiert:` | Chargen | discharged (`ja`), not discharged (`nein`), or not decided yet (`offen`) |
| `folder:` / `ordner:` | files | below every readable folder of that name, or one path such as `Vorstand/Protokolle`; global search only |
| `by:` / `von:` | files | uploaded by the member; for a folder, created by them |
| `changed-by:` / `geändert-von:` | files | last changed by the member, the person the file explorer shows under "Geändert von" |
| `format:` | files | an extension such as `pdf`, or a group such as `bild`, `dokument`, `tabelle` |

Without `typ:`, the search covers every kind that understands all
filters in the query. `semester:"WS 2025/26" charge:Senior` therefore
finds who was Senior in WS 2025/26 without naming a type, and
`ordner:Vorstand Protokoll` searches only files. A filter value with
spaces needs quotes; autocomplete inserts filters as chips, so users
rarely type them.

### Filter values match like names

Only free words are guessed. A filter value means the names it names
exactly or by their start, never by a guess, so a filter never narrows
a list in a way the user cannot see:

1. **Exact:** the whole name, ignoring case and accents:
   `status:Bursch` finds Bursch, not Inaktiver Bursch.
2. **Prefix**, when no name is exact: every word starts a word of the
   name: `status:bur` finds Bursch and Inaktiver Bursch.

A value with `*` is a wildcard over the whole name instead, where `*`
stands for any letters: `status:*bursch` finds Bursch and Inaktiver
Bursch, `status:bur*` only Bursch, and `status:*` every status. A value
that matches no name does not apply (see below), and its fix offers the
names spelled alike, such as Fux for `status:Fuxx`.

These rules hold for every filter whose values are names: `status:`,
`mitglied:`, `semester:`, `position:`, `charge:`, `amt:`, `ordner:`,
`von:`, and `geändert-von:`. Keywords with fixed words, such as `typ:`,
`format:`, or `dechargiert:`, take only those words.

### Dates filter by the date that matters for each kind

| English | German | Includes the date | `…:2025` means |
|---|---|---|---|
| `after:` | `nach:` | no | from 01.01.2026 |
| `before:` | `vor:` | no | up to 31.12.2024 |
| `since:` | `ab:` | yes | from 01.01.2025 |
| `until:` | `bis:` | yes | up to 31.12.2025 |
| `in:` | `in:` | yes | 01.01.–31.12.2025 |

Dates are written German (`01.12.2025`) or ISO (`2025-12-01`), whole or
partial (`2025`, `12.2025`), or as `heute` / `today`. The search shows
the range it used, such as "hochgeladen ab 01.01.2026".

- For **Chargen und Ämter** and **semesters**, dates compare the start
  of the semester.
- For **files**, dates compare the upload; `geändert-nach:` /
  `changed-after:` and its four siblings compare the last change.
  People follow the same pattern: `von:` is who uploaded a file,
  `geändert-von:` who changed it last.
- For **semesters**, `endet-nach:` / `ends-after:` and its four
  siblings compare the end. The newest semester, which has no end yet,
  counts as not ended.
- **Members** have no date filters.

### Words combine with AND, alternatives need OR

- Words and filters combine with AND.
- `OR` in capitals joins its two neighbours as alternatives.
  Lowercase `or`, `und`, and `oder` are words to search for.
- The same filter or type twice means OR: `charge:x charge:xx` finds
  Seniors and Conseniors. A comma says the same in one filter:
  `charge:x,xx`, as in GitHub's `label:bug,wip`. A comma always
  separates values, also inside quotes; quotes only keep spaces
  together, as in `status:"Fux,Inaktiver Bursch"`.
- A leading `-` excludes a word, phrase, filter, or type:
  `Weber -typ:datei`, `charge:x -mitglied:Weber`.

### Results can be sorted

`sort:` takes a field and an optional direction, `-auf` / `-asc` or
`-ab` / `-desc`, such as `sort:größe-ab`. Without a direction, names
sort A to Z, dates newest first, and sizes biggest first.

| Kind | Fields | Default |
|---|---|---|
| Mitglieder | `name`, `status` | name |
| Semester | `start` | newest first |
| Chargen und Ämter | `semester`, `position`, `mitglied` | newest semester first |
| Dateien und Ordner | `name`, `geändert`, `geändert-von`, `von`, `größe`, `hochgeladen` | name, folders first |

The people page sorts its grid in the browser and offers the orders
of its "Sortieren" menu instead: `sort:name` (by last name, the
default), `sort:vorname`, and `sort:eintritt` (earliest first). Only
that page takes the last two.

`sort:` needs a single kind. In global search without one, it gets a
hint. With free text, a view keeps its sort order; the global search
ranks by relevance.

### Each view searches only its own kind

The people page, the member list, the semester list, the Chargen table,
and the file explorer each fix the type, and the file explorer also fixes the open
folder. The Chargen table holds two kinds, so `typ:charge` and
`typ:amt` narrow it to one of them. These fixed parts are not in the
field. The file explorer searches the open folder and everything below
it; the title already names the folder, so the field shows
no chip for it. Users change the folder by opening another one, not by
typing `ordner:`, which the file explorer does not allow.

A view allows only the keywords its kind needs, and no `OR`:

| View | Allowed |
|---|---|
| Personen | words, phrases, `-`, `status:`, `sort:`, `gruppe:` |
| Mitglieder | words, phrases, `-`, `status:`, `sort:` |
| Semester | words, phrases, `-`, `zeitraum:`, date and end-date filters, `sort:` |
| Chargen und Ämter | words, phrases, `-`, `typ:charge`, `typ:amt`, `typ:position`, `mitglied:`, `semester:`, `position:`, `charge:`, `amt:`, `dechargiert:`, date filters, `sort:` |
| Dateiablage | words, phrases, `-`, `format:`, `von:`, `geändert-von:`, date and change-date filters, `sort:` |

Autocomplete offers only these keywords. Two letters of one, such as
"fo", suggest it, here `format:`; choosing it types the keyword, and
the suggestions then show every value it takes, not only the first few.
The empty field shows an example, such as "Mitglieder suchen, z. B.
Weber status:Fux". Anything else does not apply, as the next sections
describe.

### Groupings and periods are keywords too

`gruppe:` says how a view groups its list, such as `gruppe:semester` or
`gruppe:keine` on the photos and `gruppe:status` or `gruppe:keine` on
the people page; only views that group take it, and it never filters.
`zeitraum:laufend` and `zeitraum:vergangen` on the semester list stand
for `endet-ab:heute` and `endet-vor:heute`. So every control of a list
writes the query, and every choice shows as a tag.

Lists without a search, such as the album page or the account list,
keep their filter in the page with the same rules: a section is unset
until the user chooses, also its default, which then stays a tag such
as "Sichtbarkeit: Alle"; × and the reset unset it.

### Filter controls write the query

The filter menus and sortable columns of a view only edit the query in
its search field, as on GitHub. Choosing "Status: Fux" writes
`status:Fux`; typing `status:Fux` sets the menu.

- The query is the one state. A keyword in it is a choice the user
  made, and it applies and shows as a tag even when it equals the
  default, such as `sort:name` ("Sortieren: Nachname") or `semester:`
  ("Semester: Alle"). A keyword not in it means the view's default, with
  no tag. A tag's × and the menu's reset remove the keyword.
- A control replaces its own keyword, or appends it.
- A query a control cannot show still works; the control shows
  "Benutzerdefiniert".
- A menu section that picks several entries writes its keyword once,
  with the values joined by commas: checking Fux and Bursch writes
  `status:Fux,Bursch`, which finds either. Checking every option writes
  the keyword without a value, `semester:`, which shows as "Semester:
  Alle".
- Typed text is never rewritten: `status:Fux status:Bursch` stays as
  typed and shows as one tag, "Status: Fux, Bursch". Only a control
  that changes the keyword writes it anew, in the comma form.
- Included and excluded values are two tags: `status:Bursch
  -status:Fux` shows "Status: Bursch" and "Status: nicht Fux", each
  with its own × and its own section in the menu. A control that sets
  the included values leaves the excluded ones alone.
- Date filters have a section of their own per date, such as
  "Hochgeladen" and "Geändert" in the Dateiablage, "Beginn" and "Ende"
  on the semester list, and "Semesterbeginn" on the Chargen table:
  quick ranges ("Heute", "Dieses Jahr", "Letztes Jahr"), which write
  `in:`, and "Von" and "Bis" fields, which write `ab:` and `bis:`. The
  tag shows the filter as typed, such as "Hochgeladen: nach 2025", or
  the name of its quick range.

### A tag opens its filter

Tags stand in a row of their own under the search field and the filter
button, on every width, so the field stays free for typing and a long
tag wraps instead of being cut short. Two tags share a row while they
fit.

- **One entry or a count:** a tag shows its one chosen name, such as
  "Semester: WS 2026/27", or how many are chosen, "Semester: 3
  ausgewählt", never the whole list. Every option chosen by hand reads
  "Semester: Alle" and stays until × removes it, also where all is the
  default.
- **A press opens the filter's choice**, the same one the filter menu
  opens for it: one choice, two ways in. The tag is a button; its
  values are not edited as text there. Typed filters such as
  `status:Fux,*bursch` still work and tick their names.
- **Long lists:** a choice with more than 12 options gets a search
  field of its own above them. It only narrows the list and is no
  query: "winter 18" shows WS 2017/18 and WS 2018/19, by the semester
  spellings of the search. Chosen options stand first, then the first
  15 of the rest, then "Weitere anzeigen (n)".
- **Compact windows:** below the width where the sidebar becomes the
  menu button, every filter popup opens at full width as a sheet from
  the bottom: the filter menu, and a tag's choice, which opens the same
  sheet at its filter.

### The filter menu lists the filters first

"Filter" opens a menu with one row per filter: its name, its value as
the tag shows it, and ›. Below a line follow "Gruppieren" and
"Sortieren", then "Zurücksetzen". A click on a row, or Arrow Right,
opens that filter's choice in the menu's place, with "‹ Filter" above
it to go back; Escape goes back one step. Hovering only highlights a
row. Changed values stand out in colour. The sheet of a compact window
has the same two steps.

"Sortieren" opens the fields the list sorts by, the chosen one ticked,
and below a line the direction, "Aufsteigend" or "Absteigend". A field
starts in its natural direction (names A to Z, dates newest first);
its tag reads "Sortieren: Nachname" or, against that direction,
"Sortieren: Nachname, absteigend".

### One wording for every tag, one count for the button

Every tag reads "Name: value", with one name or a count, and "nicht"
for an excluded filter: "Status: nicht Fux". A date reads as typed,
such as "Hochgeladen: nach 2025".

"Filter (n)" counts the filters that apply, one per keyword, not per
value. Sort, grouping, free words, and parts that do not apply do not
count. While a part does not apply, the button shows a warning dot, so
the problem stays visible when the line below the field is scrolled
away or behind the keyboard.

Changes apply at once; in the sheet "Fertig" closes it and
"Zurücksetzen" removes every filter.

The global search shows the same tags in its dialog, without a filter
button, one per keyword and sign, with the keyword as typed: "typ:
datei". A press edits the tag's values in place; × or Backspace at the
start of the empty field removes it. A filter beside `OR` stays text,
since `OR` joins it to its neighbour, and so does a filter while it is
typed at the end of the query.

The existing controls keep their meaning:

| View | Control | Query |
|---|---|---|
| Mitglieder | some statuses | `status:Fux,Bursch` |
| Mitglieder | ohne Status | `status:keiner` |
| Mitglieder | nach Status sortieren | `sort:status` |
| Personen | Sortieren: Vorname, Eintritt | `sort:vorname`, `sort:eintritt` |
| Semester | Laufende und kommende | `zeitraum:laufend` (means `endet-ab:heute`) |
| Semester | Vergangene | `zeitraum:vergangen` (means `endet-vor:heute`) |
| Semester | Sortieren: Beginn, aufsteigend | `sort:start-auf` |
| Chargen und Ämter | only Chargen, only Ämter | `typ:charge`, `typ:amt` |
| Chargen und Ämter | only dechargiert, only not, only open | `dechargiert:ja`, `dechargiert:nein`, `dechargiert:offen` |
| Chargen und Ämter | a column header | `sort:` with that column |
| Dateiablage | some formats | `format:bild,pdf` |
| Dateiablage | a column header | `sort:` with that column |

### The people page searches the people it shows

The people page at `/app/people` is where most users look for someone,
and most users may not open the member list. Its search field sits
under the heading, next to the Filter button, with the example "Name
oder Biername, z. B. Weber status:Fux".

- **Same grid:** a query keeps the page's grouping and sort and shows
  only the people who match, with the matching words highlighted. A
  status whose people all fail to match disappears. Above the grid, a
  count and a link to the same query in the global search ("Auch in
  Semestern, Chargen und Dateien suchen").
- **Widening to former members:** by default the page shows people who
  have neither left nor died. When none of them matches but people who
  left or died do, the page shows those instead, grouped under
  "Ausgetreten" and "Verstorben", with a note saying why. The filter is
  not changed.
- **Guesses:** when nobody matches at all, the page shows the names
  spelled or sounding alike, as the global search does, marked as
  guesses.
- **Filter:** the status writes `status:` as in the member list, and a
  status filter the menu cannot show appears as "Benutzerdefiniert".
  The choice between current, former, and deceased people stays a
  setting of the page; the grouping is `gruppe:status` or
  `gruppe:keine`, and the order `sort:` with the page's own fields.
- **Permissions:** the page includes people who left or died only for
  users with `members.view`, the same rule as the global search (see
  below). Only then does its subtitle point to the filter for them.
- **"Alle anzeigen":** for users who may not open the member list, the
  members of the global search lead here with the same query.

### The query is part of the URL

The query of the global search and of every view is part of the URL, as
on GitHub (`/issues?q=…`). Back and forward restore it, a filtered
list can be shared as a link, and "Alle anzeigen" is such a link.

The global search's link to the Dateiablage opens the folder its
`ordner:` names, `/app/dateiablage/<id>?q=…` with the rest of the query,
since the Dateiablage always searches the open folder. The search answers
the folder's ID when `ordner:` names exactly one readable folder; otherwise
the link opens the top of the Dateiablage.

A view's link to the global search is `/app/?suche=…`: any page of the
app with `suche` in its URL opens the global search with that query.
Closing the global search removes `suche` from the URL.

### Invalid queries say how to fix them

Only what is clearly meant as a keyword can be invalid; everything else
is searched as text, even if that finds nothing.

- A known keyword with a wrong value is invalid and says what it
  expects: `typ:foo`, `dechargiert:vielleicht`, `nach:01-12-2025`.
- A known keyword without a value, such as `semester:` alone, filters
  nothing, as on GitHub: it means every semester and is no problem. In
  a view whose filter lists the keyword's values, it shows as a plain
  tag, "Semester: Alle", that opens those values; otherwise, such
  as `von:`, it stays text until a value follows.
- An unknown keyword close to a known one is invalid and offers the
  fix: `mitlgied:Weber` → "Meinten Sie mitglied:?".
- A filter the chosen type does not understand says so: "Dateien kennen
  keinen Filter semester:".
- Any other word with a colon, such as `12:30` or `Notiz:Kasse`, is
  text in the global search. In a view, whose keywords are few, a word
  of letters before a colon, such as `gi:` or `Notiz:Kasse`, is a
  keyword it does not know; `12:30` stays text. A keyword of the global
  search that the view does not offer, such as `ordner:` in the
  Dateiablage, reads the same: "Unbekannter Filter ordner:".

The global search explains each problem below its field. A view does so
in place, as the next section describes.

### A part that does not apply

In a view, an invalid part of the query, a keyword the view does not
allow, or a value its filter does not know does not empty the list. The
part leaves the field's text and shows as a red tag, dashed and crossed
out, so it never reads as a filter that applies. The rest of the query
still searches.

Below the field one line says what is wrong with each part, such as
"status: kennt „Fuxx“ nicht." or "Unbekannter Filter gi:". A
press on the red tag opens what fixes it, like a press on any tag:

- `status:Fuxx`, which matches no status: the same status section the status tag opens; a pick
  replaces the part.
- `semester:WS24` on the people page: the filters of this page,
  `status:` and `sort:`.
- `stauts:Fux`: the corrected spelling, `status:Fux`.
- `gi:`: every keyword of this page, its filters, dates, and `sort:`.
- `sort:alter`: the orders of this page.

The tag's × removes the part. Only a query with too many alternatives has no tag: it
cannot search at all, and says so.

### Search shows only what the caller may see

Every result passes the same permission checks as the page it opens:
every signed-in user finds current members, as in the member
directory, and former and deceased members only with `members.view`;
semesters need `semesters.view`; Chargen und Ämter need
`semesters.view` and `members.view`, because they name members; and
files the read rule of the Dateiablage along their whole path
(PRD 009). A result hidden by permissions looks exactly like no result:
no hint, no "keine Berechtigung", and autocomplete offers every keyword
to everyone (ADR 039).

## Alternative Solutions Considered

- **A search server such as Meilisearch or Elasticsearch.** Rejected:
  shared hosting allows no long-running process (ADR 005). The data of
  an association is small enough for the database and PHP.
- **The database's full-text index.** Rejected: it matches only whole
  words, so `Rechnung` would not find `Getränkerechnung`, and its
  settings cannot be changed on shared hosting.
- **A type prefix that takes the rest of the query**, such as
  `member:Domenik Weber`. Rejected: the same keyword would have to mean
  "find this kind" alone and "filter by this" next to another, as in
  `semester:"WS 2025/26" charge:Senior`. A separate `typ:` with filters
  has one meaning per keyword.
- **`is:member` instead of `typ:mitglied`.** Rejected: `ist:mitglied`
  reads badly in German.
- **Inclusive `after:` and `before:`.** Rejected: excluding the date
  keeps full and partial dates consistent, as in Slack; `ab:` and
  `bis:` cover the inclusive reading.
- **A generic results page for "Alle anzeigen".** Rejected: every kind
  should have one view whose search is the same query. The Chargen
  table covers the only kind without one.
- **Semester period by start date.** Rejected: "Laufende und kommende"
  would lose the running semester; end-date filters keep today's
  meaning.
- **`ordner:` relative to the folder open in the file explorer.**
  Rejected: the same query would find different results in a view and
  in the global search.
- **`ordner:` in the file explorer, replacing the open folder, shown as
  a removable chip.** Rejected: results from another folder than the
  one the title names mislead, and the chip only repeated the
  title. Typing `ordner:` there to open a folder was rejected too:
  a name can fit several folders, and clicking is the way to open one.
- **Hiding keywords or saying "keine Berechtigung" for kinds the caller
  may not see.** Rejected: both reveal missing permissions; silence
  treats them like an empty result.

## Scope

- In scope for the first version: global search, search in the people
  page, the member list, the semester list, the file explorer, and the new Chargen
  table, the query language above, typo-tolerant and phonetic
  matching, filter controls that write the query, and the query in the
  URL.
- Out of scope for now:
  - other kinds, such as events, Rundbriefe, accounts, positions
    themselves, and public pages
  - the contents of files
  - semester spellings such as `WS25` or `WiSe 25` that find a
    semester by its dates rather than its name
  - a member's status at a date, such as "who was a Fux in 2020"
  - academic titles, which members do not have yet; they need to be
    modelled in member administration first
  - end-date filters for Chargen und Ämter
  - parentheses in queries
  - recent searches, saved searches, and recently opened items
  - a navigation entry for the Chargen table

## Deferred to TDD

- The query language is parsed in the frontend and sent as typed
  criteria (ADR 042).
- The global search is one operation of an Omnisearch feature, fed by one
  source per kind that `app` provides; views use operations of their
  own features (ADR 043).
- Matching uses `LIKE` and guesses in PHP at query time, one scoring
  scale for every kind, and the access rule of the Dateiablage once
  per search (ADR 044).
- Search must answer within 300 ms for 95% of requests; measurements
  decide when the planned next steps of ADR 044 are needed (ADR 045).
