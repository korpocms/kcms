# ADR 043: Search Across Features

-   **Number:** 043
-   **Status:** Proposed
-   **Date:** 2026-12-23
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [042_search_query_language.md](./042_search_query_language.md);
    [044_text_matching_on_shared_hosting.md](./044_text_matching_on_shared_hosting.md);
    [045_performance_measurement.md](./045_performance_measurement.md)

## Context

PRD 011 searches four kinds of results owned by three features:
members (Members), semesters and Chargen und Ämter (Semesters), and
files and folders (Files). Two places search:

-   **The global search** shows the best match of all kinds, up to 5
    results per kind, counts per kind, and up to 3 Chargen of a member
    found by name, refreshed while the user types.
-   **The views** (member list, semester list, Chargen table, file
    explorer) search one kind and need full rows and paging.

Features never depend on each other, and only `app` composes them
(ADR 001, ADR 026). Every API operation belongs to a feature
(ADR 032); `app` has none. Each feature checks its own permissions in
its facade (ADR 027).

Production runs on shared hosting (ADR 005), where the number of PHP
processes that run at once is small, often a handful to a few dozen
per account. Every request starts the application, opens a database
connection, and checks the session. While a request runs, it holds one
of those processes, even after the browser has cancelled it.

## Decision Drivers

-   One request per refresh of the global search, so typing does not
    take processes away from other users.
-   Features stay independent; no feature knows another's data.
-   Every result passes the same permission checks as the page it
    opens.
-   A view and the global search find the same results for the same
    query.
-   One failing kind does not break the whole search.

## Considered Options

### Option 1: The frontend calls one operation per feature

The omnibox calls `members.search`, `semesters.search`,
`semesters.assignments.search`, and `files.search` in parallel and
merges the results.

**Advantages:**

-   No new backend module; the views use the same operations.

**Disadvantages:**

-   Four or more requests per refresh, each holding a PHP process. A
    few people searching at once can occupy most processes of a shared
    host.
-   Related Chargen of the best member need a second round trip.

### Option 2: An Omnisearch feature with sources provided by `app`

A new feature `Omnisearch` owns the operation `omnisearch.query`. Its
domain declares an extension `SearchSource`; `app` implements one
source per kind on top of the feature facades.

**Advantages:**

-   One request per refresh.
-   Follows the existing pattern of extensions implemented in `app`,
    such as `MemberFieldProvider` by `KartellverbandMemberFields`.
-   Features stay independent; `Omnisearch` knows only the interface.

**Disadvantages:**

-   A new feature and four adapters.

### Option 3: An operation owned by `app`

`app` registers `omnisearch.query` itself and calls the facades directly.

**Advantages:**

-   No new feature.

**Disadvantages:**

-   Breaks the rule that every operation belongs to a feature, and
    puts presentation code into `app`.

## Decision

Option 2 for the global search, and one operation per feature for the
views.

### Each feature searches its own data

-   Members, Semesters, and Files each get facade methods that search
    their kinds with criteria (ADR 042) translated into the feature's
    own types: members; semesters; Chargen und Ämter; files and
    folders. They return the matching records with a score and the
    total count (ADR 044). Files also return the folder a folder
    filter names when it names exactly one readable folder; the
    answer passes it on as `directoryId`, so the link to every result
    opens that folder directly.
-   These methods check permissions like the feature's lists do. Hidden
    records are left out and not counted (ADR 039).
-   Each feature exposes its method for its views as an operation,
    such as `members.search`, `semesters.search`,
    `semesters.assignments.search`, and `files.search`, with paging and
    the rows its view needs. The existing list operations stay; an
    empty query returns the normal list.
-   Filtering in the views moves from the browser to these operations,
    since matching (ADR 044) exists only in the backend.

### The Omnisearch feature combines them

-   The feature `Omnisearch` owns `POST /api/v1/omnisearch.query`. The
    request holds the criteria per kind and the kinds to search (ADR 042); the
    response holds the best match, the results per kind up to the
    limits of PRD 011, the count per kind, and related results.
-   Its domain declares the extension `SearchSource`. A source names
    its kind and the filters it understands, searches with criteria and
    a limit, and may return results related to a record of another
    kind.
-   `app` implements four sources, one per kind, each calling its
    feature's facade and turning the records into generic results: kind,
    id, title, details, highlighted ranges, and score.
-   The Chargen source returns related results for a member: their
    latest Chargen und Ämter, through the Semesters facade, in the same
    process (ADR 024).
-   `Omnisearch` picks the best match by score, cuts each kind to its
    limit, and asks for related results of the best match. Recency only
    breaks ties within one kind; equal matches of different kinds rank
    in the order of the kinds of PRD 011, so a member found by name
    ranks before their Chargen.

### Permissions and failures

-   `omnisearch.query` needs a session and no permission of its own. Each
    source returns only what the caller may see through its feature.
-   A kind the caller may not see at all, such as Chargen without
    `semesters.view`, comes back empty, not denied, so the response does
    not reveal missing permissions (PRD 011). The feature operations
    for views keep answering `403` without the permission, as other list
    operations do (ADR 039, "Not covered").
-   A source that fails, such as on a database error, marks its kind as
    unavailable in the response; the other kinds still answer.
-   A filter that a source does not understand, which the frontend
    would have refused, is a `422` with the business error code
    `UnknownFilter` of `OmnisearchErrorCode` (ADR 032).

### The frontend

-   A frontend feature `omnisearch` holds the gateway for
    `omnisearch.query` and the omnibox. `app` places the omnibox in the
    shell and turns a result's kind and id into the address of its
    page.
-   The omnibox sends a query after 250 ms without typing, only from two
    characters on, keeps at most one request open, and keeps results of
    earlier queries in the query cache, so going back sends nothing.

## Rationale

Option 1 would hold four PHP processes per refresh and per person
typing, on hosts where a few dozen are all there are; option 2 holds
one. Option 2 uses a pattern the code already has and keeps features
unaware of each other, while option 3 would make `app` a second owner
of API operations. The views keep their own operations because they
need rows and paging the global search does not; both paths call the
same facade method, so they cannot disagree.

## Consequences

### Positive Consequences

-   One request per refresh of the global search.
-   Permission checks stay in the features.
-   A new kind of result is one more source in `app` and one facade
    method, without changing `Omnisearch`.

### Negative Consequences / Trade-offs

-   One request still runs all four searches one after another, so the
    slowest kind sets the response time.
-   A new feature and four adapters to maintain.
-   Views that filtered in the browser now send a request per query.

### Neutral Consequences

-   Related results are a property of the source, so other relations
    can follow without changing the operation.

## Implementation Notes

-   The feature is named `Omnisearch`, not `Search`: the design system
    must not use a feature's name (ARCH-22), and it has components such
    as its search field and search trigger. The operation and the
    frontend feature follow the name.
-   `Omnisearch` has the Presentation and Domain layers of a feature;
    it stores nothing and has no DataAccess layer.
-   Sources are registered in the composition like other extensions.
-   The architecture rules already forbid `Omnisearch` from importing
    other features; the sources live in `App/Workflows`.
-   A source searches one kind with one criteria. `Omnisearch` runs OR
    groups one by one, combines their results by what they open,
    keeping the better score, and answers as total the larger of the
    largest total of a group and the number of combined results, since
    the overlap is not counted.
-   A result's details are data, not text: a text such as a name, a
    day, a period, or a flag such as discharged. The app formats them
    in the user's language.
-   Related Chargen und Ämter come from `positionsOfMember` of the
    Semesters facade and appear only for callers with `semesters.view`,
    like the Chargen kind itself.
-   `omnisearch.query` runs every source to the end. Stopping early
    when a time budget is used up, and marking the remaining kinds unavailable,
    is the planned next step if the measurements of ADR 045 show that
    the slowest kind keeps the search above its budget.
-   Response times of `omnisearch.query` are measured as planned in
    [ADR 045](./045_performance_measurement.md), with a budget of
    300 ms for 95% of requests.

## Security Considerations

Each source applies its feature's permissions, so `omnisearch.query`
cannot show more than the feature's own pages. Empty kinds instead of denials
avoid revealing which permissions a caller lacks; counts include only
visible records. Response times may differ slightly with hidden
records; this is accepted as in ADR 039. Criteria are validated as
described in ADR 042.

## Open Questions

None at the moment.

## References

-   PRD 011, Suche
-   PRD 009, Dateiablage

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-27              Answer the folder a     Project stakeholders
                          folder filter names,
                          for the link to every
                          file result

  2026-12-23              Name the feature        Project stakeholders
                          `Omnisearch` and the
                          operation
                          `omnisearch.query`,
                          since ARCH-22 keeps
                          feature names out of
                          the design system;
                          integer error code;
                          ranking across kinds,
                          OR groups, and details
                          as data

  2026-12-23              Run every source to     Project stakeholders
                          the end; an early stop
                          is the next step

  2026-12-23              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
