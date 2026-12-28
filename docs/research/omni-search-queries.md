# Omni Search Queries

Working note for the search design discussion. Not a PRD yet. It
collects the query syntax agreed so far and example queries with their
meaning and expected result, so that the examples can later become
unit tests of the query parser and of the search itself. Started
2026-12-22. The product behavior is in
[PRD 011](../product/011_search.md).

## Scope

Search finds four kinds of results:

- **Members**
- **Semesters**
- **Chargen and Ämter held in a semester** (assignments: member,
  position, semester)
- **Files and folders** in the Dateiablage

It is available in two places:

- **Global search** in the app shell, like Spotlight, across all kinds.
- **Search in a view** for the kind that view shows: the member list,
  the semester list, and the file explorer (below the open folder).

Both use the same query language. Search in a view is a preconfigured
query: the view fixes the type, and the file explorer also sets
`folder:` to the open folder, so the user types only text and the
remaining filters. See "Search in Views" below.

The query lives in the URL, as on GitHub
(`/issues?q=is%3Aissue+state%3Aopen`): back and forward work, a
filtered list can be shared as a link, and "show all" is a link with
a query.

Opened without a query, global search shows no results, only the
keywords as chips and an example query.

Global search shows a short list of the best matches per kind, each
with a "show all" link. Limits, so that the list fits on one screen
without scrolling:

- The single best match of all kinds on top, as in Spotlight.
- Up to 5 results per kind below it, kinds ordered by their best
  match.
- Up to 3 related Chargen and Ämter of a member found by name.
- With a single type, up to 10 results of that kind.

"Show all" opens the view of that kind with the query applied:

| Kind | "Show all" opens |
|---|---|
| Members | the member list |
| Semesters | the semester list |
| Files and folders | the file explorer |
| Chargen and Ämter | a new table view of all Chargen and Ämter |

The new view lists every assignment with semester, position, member,
and whether a Charge is discharged, newest first, with paging. Its
search is the preconfigured query `type:position`; the history of one
position is the query `charge:Senior`. For now it has no menu entry
and is reachable only from the search. It needs `semesters.view`,
like the semester page that already shows the same assignments.

Every result respects the caller's permissions on the server. A result
the caller may not see is left out without a hint (ADR 039). Files
follow the path rule of ADR 040: read access on every folder from the
top-level folder down.

## Principle

The search makes as many sensible decisions for the user as it can.
Short queries should work without keywords; keywords sharpen a query
but are rarely required.

## Syntax Agreed So Far

The model follows the GitHub search: one keyword says what kind of
result to find, every other keyword filters those results. All
keywords exist in English and German, and autocomplete and help show
both. Keywords ignore case and accents like free text, so
`geandert-nach:` works as well as `geändert-nach:`.

### Invalid Queries

An invalid query is shown as invalid, with help to fix it. Only what
is clearly meant as a keyword counts as invalid; everything else is
searched as text, even if that finds nothing.

- **Known keyword with a wrong or missing value:** invalid, with what
  the keyword expects. `mitglied:` alone, `typ:foo`,
  `dechargiert:vielleicht`, `nach:01-12-2025`.
- **Unknown word before a colon close to a keyword:** invalid, with
  the keyword it probably means. `mitlgied:Weber` → "Meinten Sie
  mitglied:?".
- **Any other word with a colon:** text. `12:30`, `Protokoll:Entwurf`,
  and `Notiz:Kasse` are searched as they are.

### Free Text

- Words without a keyword are free text.
- Every word must match somewhere in the result, in any order. Words
  match as word prefixes, ignoring case and accents (`ä` = `a`,
  `ß` = `ss`).
- What free text matches depends on the kind:

| Kind | Free text matches |
|---|---|
| Members | first and last name, Biername |
| Semesters | name |
| Chargen and Ämter | member name, position name and Kürzel, semester name |
| Files and folders | name, and below it the names of the folders on its path |

- A member found by name also brings their Chargen and Ämter as
  related results; each opens its semester.
- Former and deceased members are found like current ones and marked
  as such.
- Quoted free text is a phrase: `"Domenik Weber"` matches only these
  words in this order. Typo-tolerant and phonetic matching do not
  apply to phrases.

### Type

`type:` / `typ:` sets the kind of result.

| English | German | Finds |
|---|---|---|
| `type:member` | `typ:mitglied` | members |
| `type:semester` | `typ:semester` | semesters |
| `type:position` | `typ:position` | assignments of Chargen and Ämter |
| `type:charge` | `typ:charge` | assignments of Chargen |
| `type:office` | `typ:amt` | assignments of Ämter |
| `type:file` | `typ:datei` | files and folders |

`office` follows the code, which already calls an Amt an office.

Several types in one query are alternatives: `type:member type:file
Weber` finds members and files matching "Weber".

**Without a type**, the search covers every kind that understands all
filters in the query:

- `Domenik Weber` has no filter, so it searches every kind.
- `semester:"WS 2025/26" position:Senior` searches only Chargen and
  Ämter, the only kind with both filters.
- `folder:Vorstand Protokoll` searches only files and folders.
- If no kind understands all filters, the search says so instead of
  showing an empty result.

**With a type**, a filter that kind does not understand gets a hint,
such as "Dateien kennen keinen Filter semester:", instead of an empty
result.

### Filters

A filter takes one word as its value. A value with spaces needs
quotes: `semester:"WS 2025/26"`. In the global search, autocomplete
inserts filters as chips, so most users never type the quotes.

Which kind understands which filter:

| Filter (English / German) | Members | Semesters | Chargen and Ämter | Files and folders |
|---|---|---|---|---|
| `member:` / `mitglied:` | | | ✓ | |
| `by:` / `von:` | | | | ✓ (uploader) |
| `changed-by:` / `geändert-von:` | | | | ✓ (last change) |
| `semester:` / `semester:` | | | ✓ | |
| `position:` / `position:` | | | ✓ | |
| `charge:` / `charge:` | | | ✓ | |
| `office:` / `amt:` | | | ✓ | |
| `discharged:` / `dechargiert:` | | | ✓ (Chargen) | |
| `status:` / `status:` | ✓ | | | |
| `folder:` / `ordner:` | | | | ✓ |
| `format:` / `format:` | | | | ✓ |
| date filters | | semester start | semester start | upload |
| change-date filters | | | | last change |
| end-date filters | | semester end | | |

- `member:` matches the member's names, `semester:` the semester's
  name.
- `position:` matches Chargen and Ämter, `charge:` only Chargen,
  `office:` / `amt:` only Ämter. They match the display name and, for
  Chargen, the Kürzel. A Kürzel matches only exactly, so `charge:x`
  finds Seniors but not every name with an "x".
- `discharged:` / `dechargiert:` takes yes, no or open (`ja` / `nein` /
  `offen`) and narrows Chargen to discharged, not discharged, or not
  yet decided ones.
- `status:` matches a member's current status by name;
  `status:keiner` / `status:none` finds members without a status. It
  has no date.
- `folder:` / `ordner:` limits files and folders to those below a
  folder. It matches every readable folder of that name, wherever it
  is; a path such as `ordner:Vorstand/Protokolle` picks one. In the
  file explorer, the open folder sets it; a typed `ordner:` replaces
  that preset, so the same query finds the same results everywhere.
- `by:` / `von:` limits files and folders to those a member uploaded.
  It is separate from `member:`, so `member:Weber` alone still finds
  only Chargen and Ämter. To keep kind-specific filters learnable,
  autocomplete suggests only the filters the chosen or inferred kinds
  understand, and a filter that does not fit names the one that does,
  such as "Für Dateien: von:".
- `changed-by:` / `geändert-von:` limits files and folders to those a
  member changed last, the person the file explorer shows under
  "Geändert von". People follow the dates: the plain keyword is the
  upload, `geändert-` the last change.

### Date Filters

| English | German | Includes the date? | `…:2025` means |
|---|---|---|---|
| `after:` | `nach:` | no | from 01.01.2026 |
| `before:` | `vor:` | no | up to 31.12.2024 |
| `since:` | `ab:` | yes | from 01.01.2025 |
| `until:` | `bis:` | yes | up to 31.12.2025 |
| `in:` | `in:` | yes | 01.01.–31.12.2025 |

- Dates are written German (`01.12.2025`) or ISO (`2025-12-01`).
- Partial dates work: a year (`2025`), a month (`12.2025`, `2025-12`).
- `heute` / `today` is today: `vor:heute`, `ab:heute`.
- Other formats such as `01-12-2025` are rejected as unclear.
- The search shows the range it used, such as "hochgeladen ab
  01.01.2026", so a misread keyword is visible at once.

What a date compares depends on the kind:

| Kind | Date compared |
|---|---|
| Files and folders | upload (`created_at`) |
| Chargen and Ämter | start of the semester |
| Semesters | start of the semester |
| Members | none; members do not understand date filters |

Files have a second set of date filters for the last change
(`updated_at`), named like the date filters above with a prefix:

| English | German |
|---|---|
| `changed-after:` | `geändert-nach:` |
| `changed-before:` | `geändert-vor:` |
| `changed-since:` | `geändert-ab:` |
| `changed-until:` | `geändert-bis:` |
| `changed-in:` | `geändert-in:` |

Semesters have a set of date filters for their end, named like the
date filters above:

| English | German |
|---|---|
| `ends-after:` | `endet-nach:` |
| `ends-before:` | `endet-vor:` |
| `ends-since:` | `endet-ab:` |
| `ends-until:` | `endet-bis:` |
| `ends-in:` | `endet-in:` |

The newest semester has no end yet; it lasts until the next one
starts. End-date filters treat it as not ended, so `endet-ab:heute`
finds it and `endet-vor:heute` does not.

### File Format

`format:` is the same in both languages, since `type:` is taken. It
takes a file extension or a group:

| Value | Matches |
|---|---|
| `pdf`, `docx`, `xlsx`, … | that extension |
| `bild` / `image` | images |
| `dokument` / `document` | text documents and PDFs |
| `tabelle` / `spreadsheet` | spreadsheets |
| `präsentation` / `presentation` | presentations |
| `audio`, `video` | audio and video |
| `archiv` / `archive` | ZIP and similar |

Groups follow the stored media type (`media_type`), not only the
extension.

### Sorting

`sort:` is the same in both languages. It takes a field and an
optional direction after a hyphen: `-auf` / `-asc` or `-ab` / `-desc`.
Without a direction, each field has a natural one: names A to Z, dates
newest first, sizes biggest first.

| Kind | Fields | Default |
|---|---|---|
| Members | `name`, `status` | name |
| Semesters | `start` | newest first |
| Chargen and Ämter | `semester`, `position`, `mitglied` / `member` | newest semester first |
| Files and folders | `name`, `geändert` / `changed`, `geändert-von` / `changed-by`, `von` / `by`, `größe` / `size`, `hochgeladen` / `uploaded` | name, folders first |

- `sort:größe-ab` sorts the biggest files first, `sort:name-desc`
  names Z to A.
- `sort:` needs exactly one kind. In global search without a single
  type, it gets a hint instead of being ignored.
- A view with free text keeps its sort order; typo guesses follow
  below ("Meinten Sie …"). Global search ranks by relevance unless a
  `sort:` applies.

### Operators

- Words and filters combine with AND by default.
- `OR` in capitals combines alternatives. Lowercase `or`, `und`, and
  `oder` are search words, since they occur in names.
- A leading `-` excludes a word, a phrase, a filter, or a type:
  `typ:datei Protokoll -Entwurf`, `-"Entwurf alt"`, `-mitglied:Weber`,
  `-typ:datei`.
- The same filter twice means OR: `charge:x charge:xx` finds Seniors
  and Conseniors. Different filters combine with AND.
- No parentheses for now.

## Search in Views

### Controls Edit the Query

As on GitHub, the filter and sort controls of a view only edit the
query in the search field; the query is the single source of truth.
Picking "Status: Fux" writes `status:Fux`; typing `status:Fux` sets the
control.

- Defaults are not written: an empty field means the view's default
  filter and sort.
- A control replaces its own keyword where it stands, or appends it.
- A query a control cannot show, such as `-status:Fux`, still works;
  the control shows "Benutzerdefiniert".

The existing controls map to keywords:

| View | Control | Query |
|---|---|---|
| Members | status Fux | `status:Fux` |
| Members | without status | `status:keiner` |
| Members | all statuses | nothing (default) |
| Members | sort by status | `sort:status` |
| Semesters | "Laufende und kommende" | `endet-ab:heute` |
| Semesters | "Vergangene" | `endet-vor:heute` |
| Semesters | all | nothing (default) |
| Semesters | oldest first | `sort:start-auf` |
| File explorer | column header "Größe", descending | `sort:größe-ab` |
| File explorer | column header "Geändert von" | `sort:geändert-von` |

### Allowed Keywords

A view allows only what its kind needs. Everything else is invalid,
with a hint and a link to the same query in global search. `OR` is not
allowed in views, and neither is `typ:`, since the view fixes it.

| View | Fixed | Allowed |
|---|---|---|
| Members | `typ:mitglied` | free text, phrase, `-`, `status:`, `sort:` |
| Semesters | `typ:semester` | free text, phrase, `-`, date and end-date filters, `sort:` |
| Chargen table | `typ:position` | free text, phrase, `-`, `mitglied:`, `semester:`, `position:`, `charge:`, `amt:`, `dechargiert:`, date filters, `sort:` |
| File explorer | `typ:datei`, open folder | free text, phrase, `-`, `format:`, `von:`, `geändert-von:`, `ordner:`, date and change-date filters, `sort:` |

- The fixed parts are not in the field. The open folder shows as a
  chip, which a typed `ordner:` replaces.
- Autocomplete and "Meinten Sie …" offer only allowed keywords.
- The empty field shows an example as placeholder, such as
  "Mitglieder suchen, z. B. Weber status:Fux".

### Examples

| View and query | Expected result |
|---|---|
| Members, empty | All members, sorted by name |
| Members, `status:Fux Weber` | Füxe named Weber; the status control shows Fux |
| Members, `status:"Alter Herr" sort:status` | Alte Herren; both controls set |
| Members, `Weber OR Müller` | Invalid: `OR` is not allowed here, with a link to global search |
| Members, `typ:datei Weber` | Invalid: the view searches only members, with a link to global search |
| Members, `nach:2025` | Invalid: members know no date filter |
| File explorer, `sort:größe-ab format:pdf` | PDFs below the open folder, biggest first; the size column shows the sort |
| Semesters, `endet-vor:heute` | Semesters that have ended; the period control shows "Vergangene" |
| Semesters, `endet-ab:heute 2025` | The running and upcoming semesters with "2025" in their names |
| Semesters, `ab:heute` | Semesters starting today or later, without the running one; the period control shows "Benutzerdefiniert" |
| Global search, `sort:name Weber` | Hint that `sort:` needs a single type |
| Global search, `typ:mitglied status:Fux Weber` | Füxe named Weber |

## Matching

Results are ranked in three levels:

1. **Exact and word-prefix matches**, found in the database with
   `LIKE`.
2. **Typo-tolerant matches** by edit distance, computed in PHP over the
   names of that kind when level 1 finds little. Shown as guesses
   ("Meinten Sie …").
3. **Phonetic matches for person names** by Kölner Phonetik, so that
   Meier, Maier, Mayer, and Meyer find each other.

This needs no search server and fits shared hosting (ADR 005). A
trigram table in MariaDB is the next step if the data ever outgrows
level 2.

## Examples

Notation for the parsed meaning: `type` is the kind searched (`all`
when the filters leave every kind), `text` the free words, dates as
inclusive ranges.

### Free Text

| Query | Parsed meaning | Expected result |
|---|---|---|
| `Domenik Weber` | type: all; text: `Domenik`, `Weber` | Member Domenik Weber; the member's Chargen and Ämter, each opening its semester; files and folders whose names contain both words |
| `Weber` | type: all; text: `Weber` | Every member named Weber, their Chargen and Ämter, files containing "Weber"; a limited number per kind |
| `WS 2025/26` | type: all; text: `WS`, `2025/26` | Semester WS 2025/26 |
| `Domnik Webr` | type: all; text: `Domnik`, `Webr` | Domenik Weber as a guess ("Meinten Sie …") |
| `Getränkerechnung` (caller cannot read "Kassenwart") | type: all; text: `Getränkerechnung` | Nothing from "Kassenwart", and no hint that something was hidden |

### Type

| Query | Parsed meaning | Expected result |
|---|---|---|
| `type:member Domenik Weber` | type: member; text: `Domenik`, `Weber` | Only member Domenik Weber |
| `typ:mitglied Domenik Weber` | same as above | same as above |
| `typ:mitglied Mayer` | type: member; text: `Mayer` | Members Meier, Maier, Mayer, Meyer (phonetic) |
| `type:file Getränkerechnung` | type: file; text: `Getränkerechnung` | Files and folders whose names contain "Getränkerechnung", such as `Getränkerechnung_2025-12.pdf` |
| `typ:datei Getränkerechnungen` | type: file; text: `Getränkerechnungen` | Also the folder "Getränkerechnungen"; it opens the folder itself |
| `typ:charge Senior` | type: Charge; text: `Senior` | All Senior assignments, newest first |
| `typ:amt Hauswart` | type: Amt; text: `Hauswart` | All Hauswart assignments |
| `typ:semester 2025` | type: semester; text: `2025` | Semesters whose names contain "2025", such as SS 2025 and WS 2025/26 |

### Filters and Type Inference

| Query | Parsed meaning | Expected result |
|---|---|---|
| `charge:x` | type: Charge (inferred); Kürzel: `x` | All Senior assignments, newest first |
| `charge:Senior` | type: Charge (inferred); position: `Senior` | Same as above |
| `position:Senior` | type: Charge or Amt (inferred); position: `Senior` | Senior assignments |
| `semester:"WS 2025/26" position:Senior` | type: Charge or Amt (inferred); semester: `WS 2025/26`; position: `Senior` | Who was Senior in WS 2025/26 |
| `charge:Senior semester:"WS 2025/26"` | same as above, order does not matter | same as above |
| `typ:charge semester:"WS 2025/26" position:Senior` | type: Charge; semester: `WS 2025/26`; position: `Senior` | same as above |
| `member:Weber charge:Senior` | type: Charge (inferred); member: `Weber`; position: `Senior` | Weber's Senior semesters, or nothing |
| `mitglied:Weber semester:"WS 2025/26"` | type: Charge or Amt (inferred); member: `Weber`; semester: `WS 2025/26` | Everything Weber held in WS 2025/26 |
| `charge:x dechargiert:offen` | type: Charge (inferred); Kürzel: `x`; not decided yet | Seniors not yet discharged |
| `folder:Vorstand Protokoll` | type: file (inferred); folder: `Vorstand`; text: `Protokoll` | Files and folders named "Protokoll…" below "Vorstand" |
| `semester:WS 2025/26` | type: Charge or Amt (inferred); semester: `WS`; text: `2025/26` | Without quotes only `WS` is the filter value; the search shows the parsed filter chip, so the user sees the mistake |
| `typ:datei von:Weber Protokoll` | type: file; uploader: `Weber`; text: `Protokoll` | Minutes Weber uploaded |
| `von:Weber` | type: file (inferred); uploader: `Weber` | Everything Weber uploaded that the caller may see |
| `geändert-von:Weber` | type: file (inferred); last changed by: `Weber` | Everything Weber changed last, including files someone else uploaded |
| `von:Weber -geändert-von:Weber` | type: file (inferred); uploader: `Weber`; not last changed by `Weber` | Files Weber uploaded that someone else replaced since |
| `type:member type:file Weber` | type: member or file; text: `Weber` | Members named Weber and files containing "Weber" |
| `type:member after:2025` | rejected | Hint that members know no date filter |
| `Weber nach:2025` | type: semester, Charge or Amt, file (inferred, members drop out); text: `Weber` | Weber's Chargen and Ämter from 2026, files containing "Weber" uploaded from 2026 |
| `type:file semester:"WS 2025/26"` | rejected | Hint: "Dateien kennen keinen Filter semester:" |
| `folder:Vorstand semester:"WS 2025/26"` | rejected | Hint that no kind knows both filters |

### Dates

| Query | Parsed meaning | Expected result |
|---|---|---|
| `type:file Getränkerechnung after:01.12.2025` | type: file; text: `Getränkerechnung`; uploaded from 02.12.2025 | Matching files uploaded on 2 December 2025 or later |
| `typ:datei Getränke nach:12.2025` | type: file; text: `Getränke`; uploaded from 01.01.2026 | Matching files uploaded in 2026 or later |
| `typ:datei Getränke ab:12.2025` | type: file; text: `Getränke`; uploaded from 01.12.2025 | Matching files uploaded in December 2025 or later |
| `typ:datei Getränke in:2025` | type: file; text: `Getränke`; uploaded 01.01.–31.12.2025 | Matching files uploaded in 2025 |
| `typ:datei Getränke geändert-nach:01.12.2025` | type: file; text: `Getränke`; changed from 02.12.2025 | Matching files last changed on 2 December 2025 or later |
| `position:Senior before:01.01.1900` | type: Charge or Amt (inferred); position: `Senior`; semester start up to 31.12.1899 | Senior assignments of semesters that started before 1900 |
| `charge:x vor:1900` | type: Charge (inferred); Kürzel: `x`; semester start up to 31.12.1899 | Same as above |
| `charge:x bis:1900` | type: Charge (inferred); Kürzel: `x`; semester start up to 31.12.1900 | Also the Seniors of semesters starting in 1900 |
| `mitglied:Weber in:2025` | type: Charge or Amt (inferred); member: `Weber`; semester start 01.01.–31.12.2025 | Weber's Chargen and Ämter in semesters starting in 2025 |
| `type:file Protokoll after:01-12-2025` | rejected | Message that the date is unclear, with the accepted formats |

### Operators

| Query | Parsed meaning | Expected result |
|---|---|---|
| `typ:mitglied Weber OR Müller` | type: member; text: `Weber` or `Müller` | Members named Weber and members named Müller |
| `typ:datei Protokoll -Entwurf` | type: file; text: `Protokoll`; not `Entwurf` | Minutes whose names do not contain "Entwurf" |
| `Müller-Lüdenscheidt` | type: all; text: `Müller-Lüdenscheidt` | A hyphen inside a word is part of the word, not an exclusion |
| `Haus oder Hof` | type: all; text: `Haus`, `oder`, `Hof` | Lowercase `oder` is a search word |

### Invalid Queries and Phrases

| Query | Parsed meaning | Expected result |
|---|---|---|
| `mitglied:` | invalid | Hint that `mitglied:` needs a name |
| `typ:foo` | invalid | Hint listing the known types |
| `dechargiert:vielleicht` | invalid | Hint that `dechargiert:` takes `ja` or `nein` |
| `mitlgied:Weber` | invalid | "Meinten Sie mitglied:?", with the fixed query one click away |
| `Notiz:Kasse` | type: all; text: `Notiz:Kasse` | Searched as text; no keyword is close to `Notiz` |
| `Protokoll 12:30` | type: all; text: `Protokoll`, `12:30` | Searched as text |
| `"Domenik Weber"` | type: all; phrase: `Domenik Weber` | Member Domenik Weber, files containing the phrase; not `Weber_Domenik.pdf` |
| `"Domnik Weber"` | type: all; phrase: `Domnik Weber` | No guess for phrases; nothing unless the phrase occurs |

### File Format

| Query | Parsed meaning | Expected result |
|---|---|---|
| `format:pdf Protokoll` | type: file (inferred); extension: `pdf`; text: `Protokoll` | PDF minutes |
| `typ:datei format:bild ordner:Fotos` | type: file; group: image; folder: `Fotos` | Images below "Fotos" |
| `format:foo` | type: file (inferred); extension: `foo` | Searched as an extension, since any extension is valid; usually finds nothing |
| `format:` | invalid | Hint listing the groups and an example extension |

### Files on Their Path

| Query | Parsed meaning | Expected result |
|---|---|---|
| `Vorstand Protokoll` | type: all; text: `Vorstand`, `Protokoll` | Also `Vorstand/Protokolle/Sitzung.pdf`, ranked below files whose own names match |
| `Protokoll Sitzung Januar 2025` | type: all; text: four words | Files whose name and path together contain all four words |
| `Rechnung 12.2025` | type: all; text: `Rechnung`, `12.2025` | Text, not a date; does not find `Rechnung_2025-12.pdf` |

### OR, Exclusion, and Repeated Filters

| Query | Expected result |
|---|---|
| `typ:datei Protokoll OR Rechnung ordner:Vorstand` | `OR` binds its two neighbours: files below "Vorstand" named "Protokoll…" or "Rechnung…" |
| `charge:x charge:xx semester:"WS 2025/26"` | The same filter twice means OR: Senior or Consenior in WS 2025/26 |
| `ordner:Vorstand ordner:Convent Protokoll` | Minutes below "Vorstand" or below "Convent" |
| `mitglied:Weber OR semester:"WS 2025/26"` | Weber's Chargen and Ämter, and all of WS 2025/26 |
| `Weber OR typ:datei` | Invalid: a type is no alternative to a word |
| `Weber -typ:datei` | Everything about Weber except files |
| `charge:x -mitglied:Weber` | All Seniors except Weber |
| `typ:datei Protokoll -"Entwurf alt"` | Minutes without the phrase "Entwurf alt" |
| `typ:datei -format:bild ordner:Fotos` | Everything in "Fotos" that is not an image |

### Views

| View and query | Expected result |
|---|---|
| Member list, `Weber` | Members named Weber |
| Member list, `typ:datei Weber` | Hint that the view searches only members, with a link to the same query in global search |
| File explorer in "Vorstand", `Protokoll` | Everything named "Protokoll…" below "Vorstand", each with its path |
| File explorer in "Vorstand", `ordner:Protokolle Januar` | The typed `ordner:` replaces the view's folder: "Januar…" below every readable folder named "Protokolle", wherever it is |
| File explorer in "Vorstand", `ordner:Vorstand/Protokolle Januar` | "Januar…" below that one folder |
| Chargen table, `Weber in:2025` | Weber's Chargen and Ämter in semesters starting in 2025 |

### Names

| Query | Expected result |
|---|---|
| `Lüdenscheidt` | Finds "Müller-Lüdenscheidt"; a hyphen is a word boundary |
| `von Bülow` | Text; only `von:` with a colon is the uploader filter |
| `von:Bülow` | Files uploaded by Bülow; the filter chip "hochgeladen von: Bülow" shows how the query was read |
| `Cerevis` (a Biername) | The member with that Biername |
| `semester:"SS 2025"` | Matches the semester name |
| `TYP:DATEI Protokoll` | Same as `typ:datei Protokoll` |
| `charge:XX` | Consenior; a Kürzel matches exactly but ignores case |

### Missing Permissions

The search covers only what the caller may see. A result missing for
lack of permission looks like no result at all: no hint, no
"keine Berechtigung". Autocomplete offers every keyword to everyone,
so it reveals nothing either.

| Caller and query | Expected result |
|---|---|
| Without `semesters.view`, `charge:x` | "Nichts gefunden", as for a search that matches nothing |
| Without `semesters.view`, `Weber` | Members and files only |
| Without `members.view`, `typ:mitglied Weber` | Current members only; for a former or deceased Weber "Nichts gefunden" |

## Later

- **Semester spellings:** `semester:WS25`, `WiSe 25`, and `WS 2025/26`
  find the same semester by reading season and year from the query
  and matching them against the semester dates (winter: 1 December,
  summer: 1 June). Until then, `semester:` matches the name.
- **Status at a date:** `status:` with a date, such as "who was a Fux
  in 2020".
- **Academic titles:** `Dr. Weber` finds Weber once members have an
  academic title. Members have none yet; the title has to be modelled
  in member administration first.

## Open Questions

None at the moment. More examples may raise new ones.
