# ADR 049: Filter Tags in Search Fields

-   **Number:** 049
-   **Status:** Proposed
-   **Date:** 2026-12-26
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [034_design_system.md](./034_design_system.md);
    [042_search_query_language.md](./042_search_query_language.md);
    [043_search_across_features.md](./043_search_across_features.md);
    [048_photos.md](./048_photos.md)

## Context

PRD 011 gives the app one query language: free text, filters such as
`status:Fux` or `semester:"WS 2025/26"`, dates, and `sort:`. ADR 042
puts the language in `core/search-query`, with one keyword catalogue,
and lets the filter controls of a view only write the query.

Each page still builds its own search and filter:

-   The member list and the file explorer colour keywords in the field
    (marks) and keep a filter menu in step with the query. The file
    explorer shows its open folder as one fixed chip.
-   The photos keep their filters in the page, outside the query and the
    address, and the upload panel filters events by semester with its
    own control.
-   A filter in the field is plain text. To change `semester:WS26` the
    user edits characters; to remove it they delete them. Older users
    do not see that it is a filter at all.

The search and filter row is about to become one design system
component on every list page (`OrgSearchFilter` and `OrgListToolbar`).
This is the moment to decide how filters look and behave inside it, and
how much of that the design system owns.

## Decision Drivers

-   **Visible filters:** every active filter shows as a tag with a plain
    name and value, such as "Semester: WS 2026/27", which a press
    changes and × removes, also for older users and on a phone.
-   **One source of truth:** the query text in the address stays what is
    filtered, so links, Back, the global search, and the filter menu
    never disagree.
-   **Little code per page:** the design system owns how tags look and
    behave, the core owns the language; a page gives its data and gets
    criteria back.
-   **The architecture rules:** the design system stays feature-agnostic
    and imports no core module (ARCH-15, ARCH-22); views only switch
    (ARCH-24).

## Considered Options

### Option 1: Keep marks only

Filters stay coloured text in the field, as today.

**Advantages:**

-   Nothing to build.

**Disadvantages:**

-   Filters are hard to see, change, and remove, above all on a phone
    and for older users.

### Option 2: Filter state apart from the text

Each page holds its filters as structured state; the field holds only
free text; the address gets one parameter per filter.

**Advantages:**

-   Simple controls.

**Disadvantages:**

-   Two truths: a query typed or pasted from the global search no longer
    means the same in a view.
-   Every page maps its own parameters; the vocabulary drifts apart.

### Option 3: Tags rendered from the query text

The query text stays the truth. The core parses it; every complete
filter renders as a tag; changing or removing a tag rewrites that one
filter in the text. The design system draws the tags from a generic
model; an adapter in the core fills that model from the parsed query
and the page's values.

**Advantages:**

-   One truth, one vocabulary, links keep working.
-   The design system owns the interaction once for every page.

**Disadvantages:**

-   The field becomes a richer component than a text input.
-   The adapter must keep tags stable while the user types.

## Decision

Option 3.

### Scope

-   This ADR decides how filters show and behave in the search and
    filter row. Which words the filters use across features, in the
    backend and the frontend alike, is an application-level question
    and is decided separately; until then each feature names its own
    filters.
-   The photos are the first user: the photo overview, the album, and
    the event search of the upload panel. Their filters are held by the
    page, not yet in the address, so Back and links do not keep them
    until the adapter below exists.
-   "Personen" is the second user and the first with its filter in the
    query: a status the menu can show is a tag instead of text, through
    `tagSplit` below. The other pages, the member administration among
    them, keep their current search.

### The tags in the design system

`OrgSearchFilter` is opinionated about how search and filter behave and
flexible about the data: a page passes the search and the sections of
its filter menu, and the component does the rest.

-   **Tags come from the sections:** every multi section that differs
    from its default is a filter that applies and shows as a tag with
    the section's title and the chosen options, such as "Semester: WS
    2026/27". A page builds no tags, so the menu, the tags, and the
    count on "Filter (n)" cannot disagree.
-   **Filters are multi sections, ways of showing are single
    sections:** grouping and order show no tag; they count on the
    filter button like every changed section.
-   **Changing and removing:** a press on a tag opens its section in a
    panel below it; × returns the section to its default, and so does
    Backspace at the start of an empty query for the last tag.
-   **Layout:** tags sit inside the search field before the query, or
    after the summary when there is no search. Where the component is
    narrower than the narrow content width, such as on a phone or in a
    side panel, they take a row of their own below, so they are never
    cut short. The component measures its own width, not the screen's.
-   **Labels:** the page gives the labels of the tag's buttons, such as
    "Semester ändern" and "Filter Semester entfernen".
-   **Suggestions:** while the field has the focus and a query, the page
    may offer suggestions below it, such as semesters and events to
    filter by. The arrow keys move through them, Enter or a press
    chooses one, and the page applies it, usually as a filter that then
    shows as a tag. The field is then a combobox for assistive
    technology.
-   **Shortcut:** every search takes Cmd+F, or Ctrl+F outside Apple
    systems, from the browser's find and shows that shortcut while it
    has no focus, as the global search does with Cmd+K. A search that is
    hidden or behind an open dialog leaves the shortcut to the next.
-   **Placement:** on a list page `OrgListToolbar` holds the search and
    filter in `TemplateCollection.listToolbar` and sticks below the top
    of the page; elsewhere, such as in a side panel, `OrgSearchFilter`
    stands on its own.

The fixed folder chip of the file explorer becomes an ordinary
`ordner:` tag.

### The adapter in the core

`core/search-query` gets one public hook for views:

```ts
useQuerySearch({
  view: "photo",              // which keywords the catalogue allows
  text: address.q,            // the query in the address
  onText: writeAddress,       // after a change, typed or by a tag
  values: { semester, by },   // value sources from the page's data
  menu: ["visibility", "by", "sort"], // sections of the filter menu
})
// → { search, tags, filter, criteria, matches }
```

-   It parses the text, turns each complete filter into a tag with the
    labels of its keyword and value, and leaves the rest as free text
    with marks. A filter still being typed stays text until a space,
    Enter, leaving the field, or a pick from the suggestions completes
    it.
-   It builds the filter menu from the same keywords and values, so the
    menu, the tags, and the count on "Filter (n)" are three views of one
    query. A filter the menu cannot express, such as `-status:Fux`,
    shows only as a tag.
-   A tag change or removal replaces or removes that filter in the text
    with the serializer, leaving the rest as typed.
-   `criteria` are the criteria of ADR 042 for the view's kind, for a
    request. `matches(item, fields)` applies them to a list the page
    already holds, such as the photos of an album, with one accessor per
    filter: `{ semester: (photo) => photo.day }`.
-   Like `QueryMarkData` today, the hook returns data in the shape of
    the design system's props without importing the design system.

A page then only names its view, passes its values, writes the address,
and filters with `criteria` or `matches`.

The first piece of it exists as `tagSplit(query, keywords, isTyping)`
in `core/search-query`: it leaves the filters of the given keywords out
of the field's text and shifts the marks, and its `join` puts them back
in front of a new text from the field, so the address keeps the whole
query. A filter at the very end stays text while it is typed, until a
space. The page still builds the menu and decides which keywords are
tags: "Personen" passes `status` only while the menu can show the
status. A filter the menu cannot show, such as `-status:Fux`, stays
text, and its section shows as a tag "Benutzerdefiniert" whose ×
removes it.

### Rollout

1.  The tag field in the design system, with stories for every case.
2.  The photos use it, with filters held by the page: the overview's
    search, the album's Sichtbarkeit and "Hochgeladen von" as tags
    after the summary, and the upload panel's semester as a tag in the
    event search.
3.  After testing with the photos: the adapter in the core, then the
    member list, the file explorer, the semester list, and the global
    search.

## Rationale

The query already is the one truth of PRD 011 and ADR 042; tags only
show it better. Drawing them from a generic model keeps the design
system free of the language and gives every page the same behaviour,
while the language stays in one module that the global search shares.

## Consequences

### Positive Consequences

-   Filters are visible, changeable, and removable in the same way on
    every page and in the global search.
-   A new page gets search, filters, tags, and address handling by
    naming its kind and passing its values.

### Negative Consequences / Trade-offs

-   The field becomes a composite widget; its keyboard and screen reader
    behaviour needs careful tests.
-   Until the adapter exists, the photos map their own filters to tags.

### Neutral Consequences

-   Typing the raw syntax keeps working; tags are how it shows.

## Open Questions

-   Grouping, such as the album's "Nach Person", is neither filter nor
    sort. It can become a keyword like `sort:` or stay a view option
    outside the query.
-   Whether the member list gets `semester:`, and what it would mean.

## Revision History

-   2026-12-26: Proposed.
-   2026-12-26: Added suggestions, the Cmd+F shortcut, and the placement
    in list pages and side panels.
-   2026-12-26: "Personen" uses the bar, with its status as a tag
    through `tagSplit`, the first piece of the adapter.
