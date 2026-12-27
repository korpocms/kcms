# ADR 044: Text Matching on Shared Hosting

-   **Number:** 044
-   **Status:** Proposed
-   **Date:** 2026-12-23
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [006_database_abstraction_and_orm.md](./006_database_abstraction_and_orm.md);
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [042_search_query_language.md](./042_search_query_language.md);
    [043_search_across_features.md](./043_search_across_features.md);
    [045_performance_measurement.md](./045_performance_measurement.md)

## Context

PRD 011 asks search to match words as the start of a word, ignoring
case and accents; to treat a hyphen as a word boundary; to match a file through the folders on
its path; to add guesses that tolerate typos; and to find members by
how their name sounds (Meier, Maier, Mayer, Meyer). Results of
different kinds are ranked against each other to pick the best match
(ADR 043).

Production runs on shared hosting with MariaDB or MySQL and no
long-running process (ADR 005). Tables use `utf8mb4_unicode_ci`, which
compares `ä` equal to `a` and ignores case. `LIKE` compares letter by
letter, so `ß` does not match `ss` there. Files already use recursive
queries to compute paths (ADR 040).

The data of an association is small: hundreds to a few thousand
members, a few hundred semesters, a few thousand Chargen und Ämter,
and, after years of use, up to a few thousand folders and tens of
thousands of files.

## Decision Drivers

-   Runs on any shared host: no search server, no server settings.
-   German compound words: `Rechnung` finds `Getränkerechnung`.
-   Scores comparable across kinds.
-   No schema change until measurements show the need.
-   File access along the path stays decided in one place (ADR 040).

## Considered Options

### Option 1: A search server

Meilisearch, Elasticsearch, or Typesense indexes the data.

**Advantages:**

-   Typo tolerance and ranking out of the box.

**Disadvantages:**

-   Needs a long-running process, which ADR 005 excludes.

### Option 2: The database's full-text index

`FULLTEXT` indexes with `MATCH … AGAINST`.

**Advantages:**

-   Built into MariaDB and MySQL.

**Disadvantages:**

-   Matches whole words only, so German compound words fail.
-   No typo tolerance; minimum word length and stop words are server
    settings that shared hosting does not allow to change.

### Option 3: Index tables maintained on write

Trigram or word tables, written whenever a record changes.

**Advantages:**

-   Fast typo-tolerant matching at any data size.

**Disadvantages:**

-   Every write path of three features must keep the index current,
    plus a migration to fill it.
-   Not needed at today's data sizes.

### Option 4: `LIKE` in SQL, guesses in PHP at query time

SQL finds exact and word-start matches; PHP adds guesses over the names
of a kind when SQL finds little.

**Advantages:**

-   No schema change, no index to maintain, works on every host.
-   Handles compound words, since `LIKE` matches inside words.

**Disadvantages:**

-   The cost of a guess pass grows with the number of names.

## Decision

Option 4, with option 3 as the planned next step if measurements show
the need.

### A core module for matching

A backend core module `TextMatching` holds what every feature needs, so
all kinds match and score alike:

-   **Normalization:** lowercase, accents folded, `ß` as `ss`, hyphens
    and underscores as word boundaries. Academic titles are not handled:
    members have none yet, and they are to be modelled in member
    administration first.
-   **`LIKE` patterns:** for a word, the patterns for "starts the text",
    "starts a word inside the text", and "occurs inside the text", with
    `%`, `_`, and `\` escaped.
    A word containing `ss` or `ß` also gets the pattern of the other
    spelling, since `LIKE` does not equate them.
-   **Edit distance** on normalized text, with a threshold by word
    length: none up to 4 letters, 1 up to 8, 2 beyond.
-   **Kölner Phonetik** for person names, only for words whose code
    has at least two consonant sounds: shorter codes, such as `06` for
    Jonny, Heini, and Anna, would call too many names alike.
-   **The scoring scale**, shared by all kinds, from best to worst: the
    whole text equals the query; every word starts a word; every word
    occurs inside a word; a file matches only through its folders; a
    guess, lower the larger its distance. Among equal scores, the newer
    record ranks first.
-   **Word matches with highlights:** given the normalized fields of a
    record and the words, it decides the score and the ranges of the
    first field that matched, which results show highlighted.
-   **Filter values:** `NameResolver` turns a filter value, such as
    `status:bur`, into the names it means: the exact name, else every
    name whose words the value's words start, or, for a value with `*`,
    a wildcard over the whole name. Names are never guessed (PRD 011,
    "Filter values match like names"). Statuses,
    members, semesters, and positions resolve to IDs in PHP this way,
    and SQL filters by those IDs.

### Matching in two passes

1.  **SQL pass:** each feature's DataAccess layer builds one query with
    the patterns of every word on the fields PRD 011 names for its kind,
    plus its filters. SQL only filters: every word must start a word in
    or occur inside one of the fields. The query fetches at most 200
    rows, newest first, and a second query `COUNT`s all matches for the
    total. PHP then scores the fetched rows with `TextMatching` and
    computes their highlights, so scoring is written once instead of in
    every feature's SQL. The views of a kind, sorted by a field, sort
    and page in SQL instead and score nothing.
2.  **Guess pass:** only when the SQL pass finds no result
    and the query has no phrase. The feature loads the normalized names
    of its kind and compares them by edit distance and, for members,
    Kölner Phonetik. For files it loads only the names of the newest
    5,000 files in folders the caller may read, so the cost stays fixed
    however large the Dateiablage grows; older files are still found by
    the SQL pass. Guesses obey every other filter of the query, such as
    folder, format, people, and dates, like the SQL pass.

### Files along their path

-   Once per search, Files loads all folders with their grants and
    decides with `PathAccess` which folders the caller may read.
    Managers (`files.manage`) skip this.
-   In the same pass it builds each readable folder's path names and,
    per word, the set of readable folders whose path contains the word.
-   One SQL query then finds files and folders whose parent is readable
    and where every word matches the name or the parent is in that
    word's folder set. A match only through the path scores lower.
    A folder is a result only if the caller may read the folder itself,
    not just its parent.
-   Every file filter can be negated, such as `-format:pdf` or
    `-ordner:Archiv`.
-   **People of a file:** `von:` matches who uploaded a file or created a
    folder, `geändert-von:` who changed it last (PRD 011). Files reads
    the distinct people referenced as creator or last changer of any
    node (`NodeStore::authorRefs()`), names them with the existing
    `PersonNames::namesOf()`, and matches the names in PHP. The SQL
    query then filters by the matching references, so the person names
    stay with Members and need no join across features.

### Semester spellings

Semester names are free text, and clubs write the same semester in
several ways. The semester search (`SemesterSpellings` in Semesters)
gives each query word its other spellings, and a name matches if any
of them matches:

-   **Type:** `WS`, `WiSe`, `Winter`, and `Wintersemester` find each
    other, as do `SS`, `SoSe`, `Sommer`, and `Sommersemester`. The other
    spellings must start a word, since `ss` occurs inside
    `Jubiläumssemester`.
-   **Year pair:** `17/18`, `2017/18`, and `2017/2018` find each other.
    Two-digit years below 70 are 20xx, others 19xx. A pair whose
    second year does not follow the first, such as `12/24`, is no year
    pair.
-   **Year:** `2018` also finds the pair that ends in it, such as
    `WS 2017/18`. A two-digit year such as `18` already occurs in both
    `2017/18` and `2018/19`, so `Winter 18` finds both winters.
-   Phrases keep their exact spelling. Each word is scored and
    highlighted in the spelling the name uses.
-   Chargen und Ämter match the semester name the same way.
-   **`semester:` filter:** NameResolver compares the value with every
    type as WS or SS against the name as written, with year pairs in
    full, and with year pairs in short. A pair in the value keeps the
    year length it was typed in, so no century is guessed:
    `semester:"WiSe 17/18"` finds WS 2017/18, and `semester:"Winter 18"`
    finds WS 2017/18 and WS 2018/19.

### Planned next steps

Each is taken only when the measurements of [ADR 045](./045_performance_measurement.md)
show the need:

-   **Cache the readable folders** per caller's groups and a version
    counter of the Dateiablage, which every change of folders or grants
    increases, in the installation's cache directory (ADR 019).
-   **Pass long lists of folder ids** through a temporary table instead
    of `IN (…)`.
-   **A trigram table** per kind (option 3) to replace the guess pass.

## Rationale

The data sizes allow matching at query time, and `LIKE` is the only
built-in mechanism that handles German compound words. Doing guesses in
PHP keeps the schema unchanged and puts typo tolerance and phonetics in
one module instead of in SQL dialects. One scoring scale is required by
ADR 043's best match. Limiting the guess pass for files by count, not by
age, keeps its cost fixed while the SQL pass still searches every file.
Computing file access once per search reuses `PathAccess`, the only
place that decides access in the Dateiablage, instead of a second rule
in SQL.

## Consequences

### Positive Consequences

-   No migration, no index, nothing to keep current on write.
-   All kinds match and score the same way.
-   Works on every supported database and host.

### Negative Consequences / Trade-offs

-   Every search on files loads all folders, so its cost grows with the
    number of folders.
-   Path matching is done in PHP and name matching in SQL; where PHP's
    normalization and the database collation differ, results may differ
    slightly.
-   Guesses for files cover only the newest 5,000 files.
-   `LIKE '%word%'` cannot use an index, so the SQL pass reads whole
    tables; fine at today's sizes.
-   Search ranks only the newest 200 matches of a kind. When more
    records match, a better match among the older ones is not ranked
    first; the total from `COUNT` is still exact, and a narrower query
    or a view sorted by a field finds the rest.
-   Filtering by person loads the names of every person who ever
    created or changed a file, which grows with the number of authors,
    not of files.

### Neutral Consequences

-   The thresholds (3 results, 5,000 files, distance by length) are
    constants in code and can change without a migration.

## Implementation Notes

-   `TextMatching` is pure PHP without database access; features call
    it from their Domain and DataAccess layers.
-   Expected results of the research note's examples become integration
    tests per feature with seeded data.
-   Ranking among equal scores uses the semester start for semesters and
    Chargen, the upload for files, and the name for members.

## Security Considerations

Words reach SQL only as bound parameters inside escaped `LIKE`
patterns. The guess pass for files loads names only from folders the
caller may read, and the SQL pass filters by the same readable folders,
so neither reveals files outside the caller's access. Names loaded for
guesses stay in the request and are not cached.

## Open Questions

None at the moment.

## References

-   PRD 011, Suche
-   Kölner Phonetik (Hans Joachim Postel, 1969)
-   MariaDB and MySQL documentation on `utf8mb4_unicode_ci` and `LIKE`

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-27              Semester search,        Project stakeholders
                          Chargen und Ämter, and
                          the semester: filter
                          find other spellings of
                          the type and year pair

  2026-12-27              Filter values resolve   Project stakeholders
                          by NameResolver: exact,
                          prefix, or wildcard;
                          semester and position
                          filters by ID

  2026-12-23              Guess only when nothing Project stakeholders
                          matches; no sound match
                          on codes with fewer
                          than two consonants

  2026-12-23              WordMatch returns       Project stakeholders
                          highlights for every
                          field; search answers
                          carry `guessed`

  2026-12-23              File filters can be     Project stakeholders
                          negated; guesses obey
                          the other filters; a
                          folder is a result
                          only if it is readable
                          itself

  2026-12-23              Filter in SQL, score    Project stakeholders
                          and highlight the
                          newest 200 matches in
                          PHP; match the people
                          of files through their
                          references and
                          PersonNames

  2026-12-23              Leave academic titles   Project stakeholders
                          out until members have
                          them

  2026-12-23              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
