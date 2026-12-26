# ADR 042: Search Query Language

-   **Number:** 042
-   **Status:** Proposed
-   **Date:** 2026-12-23
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [026_source_layout.md](./026_source_layout.md);
    [029_spec_first_api.md](./029_spec_first_api.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [043_search_across_features.md](./043_search_across_features.md);
    [044_text_matching_on_shared_hosting.md](./044_text_matching_on_shared_hosting.md)

## Context

PRD 011 adds a search with a query language modelled on the GitHub
search: free text, phrases, a type (`typ:mitglied`), filters
(`charge:x`, `ordner:Vorstand`), date filters (`nach:12.2025`),
`OR`, exclusion with `-`, and `sort:`. Every keyword exists in English
and German. The research note
[Omni Search Queries](../../research/omni-search-queries.md) holds
about 100 agreed examples with their parsed meaning.

Several parts of the app need to understand a query while the user
types, not only when it is sent:

-   The omnibox shows filters as chips, autocompletes keywords, and
    offers fixes such as "Meinten Sie mitglied:?".
-   The filter and sort controls of the member list, the semester list,
    the Chargen table, and the file explorer only edit the query; they
    must find and replace their own keyword in it.
-   Each view allows only some keywords and reports the others as
    invalid.
-   The query is part of the URL.

The backend must still validate everything it receives, and the API is
specified first in OpenAPI (ADR 029).

## Decision Drivers

-   One definition of the language, so the omnibox, the views, and the
    controls cannot disagree.
-   Immediate feedback while typing, without a request per keystroke.
-   Typed, validated requests as for every other operation (ADR 029,
    ADR 032).
-   The agreed examples become tests.
-   Little code to keep in sync between PHP and TypeScript.

## Considered Options

### Option 1: Parse in the backend only

The frontend sends the raw query string; the backend parses it and
returns the parsed form with the results.

**Advantages:**

-   One parser, in the language that also checks permissions.

**Disadvantages:**

-   Chips, autocomplete, and controls need a parse on every keystroke,
    so either a request per keystroke or a second parser in the
    frontend after all.
-   The request is an unstructured string, not a typed OpenAPI schema.

### Option 2: Parse in both, kept equal by shared fixtures

A TypeScript and a PHP parser of the same grammar, both tested against
one fixture file of examples.

**Advantages:**

-   Any client could send raw queries.

**Disadvantages:**

-   Two parsers, two keyword catalogues, and every change made twice.
-   Error messages and suggestions must match in both.

### Option 3: Parse in the frontend, send typed criteria

The frontend parses the query and sends the result as typed criteria;
the backend validates the criteria like any request body.

**Advantages:**

-   One parser, where the language is needed while typing.
-   Requests are typed and documented in OpenAPI.
-   The backend stays free of German and English keywords.

**Disadvantages:**

-   Another client, such as a plugin, has to build criteria instead of
    sending a query string.

## Decision

Option 3.

### The query module in the frontend core

-   A core module `core/search-query` in the frontend holds the whole
    language: the keyword catalogue, the parser, type inference, the
    serializer, and date resolution. It is core, not a feature, because
    the views of Members, Semesters, and Files and the omnibox all use
    it, and features must not depend on each other (ADR 026).
-   **The keyword catalogue** is data: for every keyword its English and
    German spellings, the kind of value it takes (text, Kürzel, yes or
    no, date, sort field, format group), and which result kinds
    understand it. Inference, validation, autocomplete, and the help
    text are derived from it.
-   **The parser** turns a query string into a parsed query: the
    criteria per kind, plus problems with their position in the string
    and a suggested fix, such as an unknown keyword close to a known
    one. Keywords ignore case and accents. A keyword without a value,
    such as `status:` alone, filters nothing, as on GitHub.
-   **The serializer** writes a parsed query back to a string and lets a
    control replace or remove its own keyword in place, leaving the rest
    of the user's text untouched.
-   **Views** call the parser with their fixed kind and their allowed
    keywords (PRD 011, "Each view searches only its own kind"). A view
    may name its own sort fields: local fields, such as the people
    page's `vorname` and `eintritt`, are orders it keeps in the
    browser; only views that name them take them, and they never reach
    the criteria.
-   **Albums** are a kind of their own that only the photo overview
    searches, in the browser, by its words and `semester:` (PRD 013). The global search does not offer the kind, lists no
    keyword only albums understand, and never sends album criteria to
    the API.

### Criteria in the API

The API receives criteria, never a query string. Criteria are the same
for every kind:

-   `words`: the free words, normalized only by trimming.
-   `phrases`: quoted phrases.
-   `excluded`: excluded words and phrases.
-   `filters`: a list of `{ name, values, negated }`. `name` is the
    canonical English keyword without colon, such as `member`,
    `charge`, `folder`, `discharged`, or `format`, so the backend never
    sees German keywords.
-   `dates`: a list of `{ field, from, to }` with inclusive ISO dates,
    either end open. `field` is `start`, `end`, `uploaded`, or
    `changed`. Exclusive keywords and partial dates are already
    resolved: `nach:2025` arrives as `from: 2026-01-01`.
-   `sort`: `{ field, direction }`, or none for the default.

Several values of one filter, and several types, mean OR; different
filters mean AND (PRD 011). An `OR` between words or filters that the
criteria above cannot express is sent as several criteria for the same
kind, whose results the backend combines.

### Limits

A query is at most 200 characters; criteria have at most 10 words and
phrases and 10 filters. The frontend refuses longer queries with a
hint; the backend refuses larger criteria with `400`.

### The query in the URL

The query string itself, as the user typed it, is the `q` parameter of
the address of the omnibox and of every view. Opening such an address
parses it again.

### Tests

The examples of the research note become fixtures of the parser: query,
view or global search, expected criteria or problems. They run in a new
Vitest project `unit` for plain TypeScript logic (`*.test.ts` files next
to the code, `npm run test:unit`), next to the existing Storybook and
architecture projects. Expected results with data are
tested in the backend per feature (ADR 044).

## Rationale

The language exists for people typing into a field, and almost
everything it does happens while they type: chips, suggestions, and
controls. Parsing where that happens avoids both a request per
keystroke and a second parser. Sending criteria instead of strings keeps
the API typed and language independent, as ADR 029 asks, and the
backend validates them as it validates any request. Option 2 would give
other clients raw queries, but no such client is planned, and the price
is every grammar change made twice.

## Consequences

### Positive Consequences

-   One grammar, one catalogue, one set of error messages.
-   Controls can edit the query without a server round trip.
-   The API documents exactly what a search may ask for.

### Negative Consequences / Trade-offs

-   A plugin or script that wants to search must build criteria.
-   The frontend gains a test project and a module of non-trivial
    logic.

### Neutral Consequences

-   Links with `q` keep working if the language grows, as long as old
    keywords stay valid.

## Implementation Notes

-   The catalogue is a TypeScript constant, not a generated file; it has
    no backend counterpart.
-   Date resolution needs "today" in the instance's time zone, not the
    browser's. The session the app loads at startup,
    `v1/access.session.get`, carries the instance's time zone as
    `timeZone`, such as `Europe/Berlin`. `app` hands it to
    `core/search-query` through `SearchQueryProvider`, whose
    `useSearchQuery()` returns the time zone and today's date in it for
    the parser; the module sends no request of its own.
-   Generated TypeScript types of the criteria come from the OpenAPI
    spec as for every request (ADR 029); the parser produces values of
    those types.

## Security Considerations

The criteria are untrusted input. The backend validates them against
the schema, refuses unknown filter names per kind (ADR 043), escapes
`%`, `_`, and `\` before using words in `LIKE` patterns (ADR 044), and
enforces the limits above. The query string in the URL can contain
names; it stays in the app's own addresses and is not logged by the
backend, which only sees criteria.

## Open Questions

None at the moment.

## References

-   PRD 011, Suche
-   [Omni Search Queries](../../research/omni-search-queries.md)
-   GitHub search syntax, as the model for type and filters

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-27              Add gruppe: for the     Project stakeholders
                          grouping and zeitraum:
                          for the semester period

  2026-12-26              A keyword without a     Project stakeholders
                          value filters nothing,
                          as on GitHub

  2026-12-26              Add local sort fields   Project stakeholders
                          for the people page

  2026-12-26              Drop veranstaltung:,    Project stakeholders
                          since an event has one
                          album, which its title
                          finds

  2026-12-26              Add the album kind and  Project stakeholders
                          veranstaltung: for the
                          photo overview

  2026-12-23              Name the session field  Project stakeholders
                          and the provider that
                          carry the time zone;
                          name the unit test
                          project

  2026-12-23              Take the time zone for  Project stakeholders
                          dates from the session

  2026-12-23              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
