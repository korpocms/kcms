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
    explorer showed its open folder as one fixed chip.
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
-   Pages that search keep their filters in the query and the address
    through the adapter below, so Back and links keep them: the photo
    overview, "Personen", the member administration, the file explorer,
    the semester list, and the Chargen table.
-   The global search keeps its own field in its dialog; it shares the
    language, not this bar.
-   The album's Sichtbarkeit and "Hochgeladen von" and the upload
    panel's semester stay held by the page: they narrow one album or
    one upload, not a search worth keeping in the address.

### The tags in the design system

`OrgSearchFilter` is opinionated about how search and filter behave and
flexible about the data: a page passes the search and the sections of
its filter menu, and the component does the rest.

-   **Tags come from the sections:** every multi section that differs
    from its default, or that the user set on purpose (`isSet`, such as
    `semester:` for every semester, shown as "Semester: Alle"), is a
    filter that applies and shows as a tag with
    the section's title and the chosen options, such as "Semester: WS
    2026/27". A tag shows its one chosen option or how many are chosen,
    "Semester: 3 ausgewählt", never the list. A page builds no tags, so
    the menu, the tags, and the count on "Filter (n)" cannot disagree. An option's count, such as
    "Fux (5)", shows in the menu, not in the tag.
-   **Ways of showing are tags too:** a single section, such as the
    grouping or the order, shows as a tag while it differs from its
    default or is set, such as "Gruppieren: Nicht gruppieren" or
    `sort:name` as "Sortieren: Nachname", so the bar says
    everything the filter button counts. Typing a section's title or an
    option's name, such as "grupp" or "Vorname", suggests the options of
    single sections; choosing one replaces the typed word and picks the
    option once the field has the new text.
-   **Changing and removing:** a tag is a button: a press opens its
    section in a panel below it, the same section the filter menu opens
    for it; its values are never edited as text there. × unsets it
    (`onUnset`), back to its default.
-   **Layout:** tags stand in a row of their own below the search and
    filter, or after the result when there is no search, on every width,
    so the field stays free for typing; they wrap and are never cut
    short. Each tag is drawn once.
-   **Filter menu:** "Filter" opens a list with one row per section:
    its title, its value as its tag shows it, and ›. Single sections
    follow below a separator, then the reset. A click on a row or Arrow
    Right shows the section in place, the same component a tag opens,
    with "‹ Filter" above it; Escape or "‹ Filter" goes back. Hover only
    highlights, which is calmer for older members than a cascade that
    opens on hover. The order section shows its fields and, below a
    separator, the direction, each ticked (`sort` sections).
-   **Long option lists:** a multi section with more than 12 options
    gets a search field of its own that narrows its options by their
    label and `matches`, such as a semester's other spellings, without
    writing the query; chosen options stand first, then the first 15 of
    the rest, then "Weitere anzeigen (n)".
-   **Count and sheet:** "Filter (n)" counts the sections that filter;
    a section that only says how the list shows (`showsOnly`, such as
    the order or grouping) only enables the reset. A part that does not
    apply shows a warning icon on the button. A negated section
    (`negated`) reads "Status: nicht Fux" in its tag and menu. Where the
    window is too narrow for the sidebar (`besideTheSidebar`), every
    filter popup opens at full width as a sheet from the bottom: the
    menu, with the same two steps, with the reset and "Fertig" in its footer, and a press on a tag
    opens that sheet at the tag's section.
-   **Excluded values and dates:** a multi section's `excluded` part,
    such as Fux for `-status:Fux`, becomes a section and tag of its own.
    A `dates` section holds quick ranges and from and to fields; the
    core builds one per date basis a page names (`dates` of
    `useQuerySearch`), and `labelledDateSections` adds the titles and
    the shared labels.
-   **Global search:** `globalTags` turns the filters of a global query
    into tags, except one beside `OR` or still typed at its end; the
    omnibox shows them before its field without a filter button and
    edits them in place without a panel.
-   **Labels:** the page gives the labels of the tag's buttons, such as
    "Semester ändern" and "Filter Semester entfernen".
-   **Result:** the page may give a result, such as "12 von 48 Fotos",
    with a link onward, such as to the global search; it shows on a line
    below the search. When nothing matched while a filter applies, the
    result offers the filter's reset.
-   **Done typing:** Enter without a chosen suggestion and leaving the
    field tell the page the user is done typing, so a filter typed last
    becomes a tag.
-   **Suggestions:** while the field has the focus, the page may offer
    suggestions below it, grouped under headings that say what a pick
    does, such as "Filtern nach Semester" or "Gruppieren": values on an
    empty field, or
    semesters to filter by while the user types. The arrow keys move through them, Enter or a press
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

The open folder of the file explorer is where the search starts, not a
filter: it is not in the field, neither as a tag nor as a chip, and the
file explorer does not allow `ordner:` (PRD 011).

### The adapter in the core

`core/search-query` has one public hook for views, `useQuerySearch`:

```ts
const query = useQuerySearch({
  view: "photos",                  // which keywords the catalogue allows
  text: address.q,                 // the query in the address
  onText: writeAddress,            // "typing" or "control"
  filters: [                       // the keywords that become tags
    { keyword: "semester", offers: "every", values: semesters },
  ],
});
// → { parsed, settled, text, search, sections, choice, write, reset }
```

-   **Tags:** every filter of the given keywords leaves the field's text
    and shows as a tag; the address keeps the whole query. A filter at
    the very end stays text while it is typed, until a space, Enter,
    leaving the field (`search.onCommit`), or a pick from the
    suggestions completes it.
-   **Values:** a value means the exact name, else every name its words
    start, or, with `*`, the names a wildcard over the whole name finds;
    names are never guessed (PRD 011, "Filter values match like names").
    One function, `resolve`, holds these levels; the menu's ticks, the
    tag's names in brackets, and the parts that do not apply all read it. The
    backend runs the same levels for the global search. A comma separates
    values (`status:Fux,Bursch`), which means the same as the keyword
    typed once per value; the menu writes the comma form, and typed text
    is never rewritten.
-   **Ticking:** ticking adds a name, unticking removes it from what a
    typed value means, so a pattern or partial value becomes the names
    it still means.
-   **Menu:** `sections` are the menu's sections for the same keywords,
    so the menu, the tags, and the count on "Filter (n)" are three views
    of one query. `offers: "every"` lists every value and means all
    without a filter, such as statuses; `offers: "chosen"` lists only
    the values picked from the suggestions and means none without a
    filter, for values too many to list. A filter the menu cannot show, such as
    `-status:Fux`, is one option with its text, so
    its tag reads "Status: -status:Fux"; choosing values replaces it,
    and its × removes it.
-   **Suggestions:** on an empty field every value of each filter;
    after a keyword, all its values; otherwise the values that contain
    every word typed, such as the semester for "ws 2026". A pick
    adds the value as a tag. Suggestions never show the shorthand: the
    view puts them under a heading that says what a pick does, such as
    "Filtern nach Status".
-   **In the component:** the page hands `search.problems` and
    `search.completions` to `OrgSearchFilter` as they are, with the
    shared `searchLabels` as `queryLabels`; the component does the rest.
    Each part shows as a red tag; its panel is the filter's own section
    where the part means one, such as the statuses, otherwise the
    part's fixes. One line below the field words what is wrong.
    Completions stand first under their own heading.
-   **Order and grouping from the core:** `sortSection(fields)` builds
    a page's order section from the fields it sorts by, each with its
    natural direction, the first the default, plus the direction; both
    write `sort:`. `groupSection` builds
    the grouping menu from the view's `gruppe:` values;
    the view adds only titles and labels with `labelledSections`. A
    filter on `typ:` is a filter like any other.
-   **Filters without a search:** `usePageFilters` keeps a page's own
    filter sections (unset or chosen, also the default) for bars in
    filter-only mode, such as the album page and the admin lists.
-   **Completions:** `search.completions` complete the word being
    typed: from two letters, the view's keywords it starts, such as
    `format:` for "fo", which a pick types so the keyword's values
    follow; after a keyword without a filter of the page, such as
    `sort:`, the values it takes, which a pick writes. They show query
    text, since the user is typing it, under the heading "Suche
    ergänzen".
-   **Parts that do not apply:** an invalid part, a keyword the view
    does not allow or does not know, such as `gi:`, or a value a filter
    with known values does not know, such as `status:Fuxx`, which
    matches no status (PRD 011, "Filter values match like names"), leaves the
    text like a tag. `search.problems`
    describes each, without text: the part, its problem code, the
    keyword it means, and fixes that replace it, such as the filter's
    values, the view's keywords, or a corrected spelling. `settled`
    leaves these parts out, so the rest still searches (PRD 011, "A part
    that does not apply").
-   **Filtering:** `settled` is the query once typing pauses; pages send
    its criteria (ADR 042) or, like the photos, filter a list they hold
    by its groups. `choice(keyword)` says what a keyword chooses, such
    as for the upload panel's prefill.
-   **Sections the page builds:** filters the adapter cannot take, such
    as `typ:` or a period of end dates, stay sections of the page.
    `tagged` names, for the parsed query, their keywords while the
    page's section shows them as a tag, so they leave the text too.
-   **Words:** the hook knows no UI text. Sections come without titles
    and suggestions without details; the view adds them, and the shared
    words of every bar, such as "Filter" or "⌘F", come from
    `core/i18n`'s `searchLabels`.
-   Like `QueryMarkData`, the hook returns data in the shape of the
    design system's props without importing the design system.

A page then only names its view, passes its values, writes the address,
and filters with the settled query.

### Rollout

1.  The tag field in the design system, with stories for every case.
2.  The photos, then the adapter in the core.
3.  Every page that searches: "Personen", the member administration,
    the file explorer, the semester list, and the Chargen table.
4.  Pages that only filter keep the filter button alone until they get
    a search.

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
-   The adapter knows no UI text, so each view adds the titles of its
    sections and suggestions.
-   Suggestions match a value's label as the view model knows it, such
    as `bild`, not the view's "Bilder".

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
-   2026-12-26: The adapter `useQuerySearch` exists; the photo overview
    and "Personen" use it. Added the result line, done typing, keyword
    suggestions, and counts that stay out of tags.
-   2026-12-26: Every page that searches uses the adapter; added
    `tagged` for sections the page builds; the folder stays a chip.
-   2026-12-26: Grouping and order show as tags when changed, and their
    options are suggested when typed; an order kept as `sort:` leaves
    the text while its tag shows.
-   2026-12-26: Suggestions stand under headings that say what a pick
    does and never show the shorthand; an empty field suggests values,
    not keywords.
-   2026-12-27: Order and grouping menus come from the core; `gruppe:`
    and `zeitraum:` are keywords; `typ:` is a generic filter; bars
    without a search use `usePageFilters` and the same component.
-   2026-12-26: The query is the one state: a control writes its choice
    also when it equals the default, and a set section shows as a tag;
    choosing every option writes the keyword without a value ("Alle");
    × and the reset unset it.
-   2026-12-26: A keyword without a value filters nothing; where the
    view can list its values, it shows as a plain tag ("Semester:
    Alle") that opens them, otherwise it stays text.
-   2026-12-26: In a view, any word of letters before a colon that is no
    keyword is a part that does not apply; its tag offers every keyword
    of the view.
-   2026-12-26: The search component shows the parts that do not apply
    as red tags whose panel fixes them, and the completions, from the
    data the page passes; unknown filter values are such parts; no link
    to the global search.
-   2026-12-26: The photos filter by semester only; an event has one
    album, which its title finds.
-   2026-12-26: Parts that do not apply show as red chips with fixes,
    and the rest of the query still searches; typed keywords complete,
    and suggestions show every value.
-   2026-12-27: The open folder no longer shows as a chip, and the file
    explorer no longer allows `ordner:`; `MolQueryField` drops
    `fixedChip`.
-   2026-12-27: Filter values resolve exactly, by prefix, or by a `*`
    wildcard, never by a guess; commas separate values
    and the menu writes them; a filter's tag is edited in place with its
    section open, and its ticks always show what the text means.
-   2026-12-27: Version A of the search ideas: one wording for tags
    ("…" after a prefix, "nicht" for exclusion), the button counts only
    filters and warns about parts that do not apply, and phones open the
    filter as a bottom sheet.
-   2026-12-27: Excluded values are a tag of their own; dates sections
    with quick ranges and fields; a tag on a phone opens the sheet at its
    section; the global search shows its filters as tags.
-   2026-12-27: Tags stand below the search on every width and show one
    option or a count; a tag is a button that opens the section the
    filter menu opens, no longer edited in place outside the global
    search. The filter menu lists its sections as rows that open in
    place;
    the order section splits field and direction; long option lists get
    a search; every filter popup is a full-width sheet below the
    sidebar breakpoint.
