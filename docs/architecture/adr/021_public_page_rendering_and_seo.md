# ADR 021: Public Page Rendering and SEO

-   **Number:** 021
-   **Status:** Proposed
-   **Date:** 2026-12-06
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [022_page_content_and_revision_lifecycle.md](./022_page_content_and_revision_lifecycle.md);
    [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [038_events_and_calendar_feeds.md](./038_events_and_calendar_feeds.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md)

## Context

Every installation needs public pages with content and metadata available
in the initial HTTP response. Search discovery matters across all
instances. The product also needs a rich React application for logged-in
users and must remain deployable on ordinary PHP shared hosting without
Node.js in production.

The public-page editor and its content model are separate decisions from
how visitors receive those pages. Page records and revisions are defined
in ADR 022; block definitions and renderers are defined in ADR 023.

## Decision Drivers

-   Return complete, meaningful HTML for public page requests.
-   Keep the React application for the authenticated product experience.
-   Support PHP shared hosting without a persistent Node.js process.
-   Give each instance a predictable route boundary for the app, API,
    and public pages.
-   Provide a defined SEO model and useful search-engine discovery.
-   Avoid making a generated-page cache part of the source of truth.

## Considered Options

### Option 1: Client-render public pages with React

Serve an application shell and have the visitor's browser fetch page
content and render it with React.

**Advantages:**

-   Reuses client-side rendering patterns and components.
-   Can provide highly interactive public experiences.

**Disadvantages:**

-   The initial response does not contain the page content unless an
    additional rendering or pre-rendering system is introduced.
-   Adds client JavaScript and a second public rendering path to
    maintain.

### Option 2: Render public pages in PHP

Resolve the public URL in PHP, load its published page revision, and use
the PHP block renderers to produce the initial HTML response.

**Advantages:**

-   Page content and metadata are present in the initial response.
-   Uses the existing PHP production runtime and shared-hosting model.
-   The same renderer can serve published pages and authenticated
    previews.

**Disadvantages:**

-   Each block needs a server renderer as well as an editor interface.
-   Rendering and plugin failures need controlled degradation.

## Decision

Use PHP to render public pages into complete HTML responses. The React
application is the authenticated user application and is served under
`/app/`. The PHP application API is served under `/api/`. Files and
other delivered content go through `/content/` (ADR 041), calendar
feeds through `/feeds/` (ADR 038), and apps that sync contacts or the
calendar (ADR 046) or open the Dateiablage as a drive (ADR 052) use
`/dav/`. Other paths are resolved as public
URLs by the CMS page router; `app`, `api`, `content`, `dav`, and `feeds`
cannot be used as the first segment of a page path. Features never add
further top-level segments; they register a prefix below `/content/`
instead (ADR 041). Web-server rewrite
rules must preserve these boundaries and must not send public paths to
the React application fallback.

Each installation has exactly one selected homepage at `/`. Installation
provisions a basic published homepage as a normal editable CMS page.
Admins can replace it with another published page, but the instance must
always retain a selected homepage.

All authored public pages are created and owned by the CMS. Plugins may
provide blocks that admins place on those pages; plugins do not register
public pages or public page routes. Pages use a shared instance template
for global site chrome such as header, navigation, and footer. They
share the design tokens and the colour theme of the installation with
the React application through two linked style sheets (ADR 034).

SEO metadata uses defined page attributes stored with a page revision.
The initial field set includes a search title, description, social title,
social description, social image, and an indexing choice. The canonical
URL is generated from the page's current URL. Site identity and business
contact data are instance-level settings, not per-page custom fields.
The system does not provide arbitrary user-defined HTML head tags.

The CMS generates an XML sitemap from published, indexable pages.
Unpublished, restricted, and `noindex` pages are excluded. The sitemap
is generated from the page registry and is not stored as page content.

Authenticated page previews use the same PHP renderer as public pages.
Only users granted the instance's unpublished-preview permission may
view an unpublished revision. Preview access requires an account; the
system does not create public share links for unpublished content.

Generated full-page HTML caching is not part of the initial rendering
architecture. It may be introduced later as a disposable optimization
if measurements justify it.

Recoverable renderer failures must degrade at the narrowest safe
boundary. A failed block must not fail the whole page request; the block
is omitted from public output, logged for administrators, and shown as
an error in the editor preview.

## Rationale

PHP rendering keeps public content in the initial response and fits the
deployment runtime already chosen for the application. React remains
available for the logged-in editor and other product features. A shared
server renderer for previews and published pages avoids maintaining
separate public output implementations.

## Consequences

### Positive Consequences

-   Public content and metadata do not depend on browser JavaScript to
    appear in the initial HTML.
-   Public rendering fits conventional PHP hosting.
-   Preview and published output use the same block renderers.
-   Route ownership is explicit and plugins cannot claim public page
    URLs.
-   Sitemap contents follow published page state and indexability.

### Negative Consequences / Trade-offs

-   Public rendering requires PHP renderers for core and plugin blocks.
-   Server-rendered previews require authenticated requests to the PHP
    application.
-   A failed block can be absent from a visitor's page until repaired.

### Neutral Consequences

-   Page content, publication, and block contracts are specified in
    ADRs 022 and 023.
-   A later HTML cache must remain disposable and be invalidated when
    rendered dependencies change.

### Path language

-   **Paths the system defines** are English, in lower case, with
    hyphens between words: the reserved segments, every path below
    `/app/`, `/api/`, `/content/`, `/dav/`, and `/feeds/`, and every query
    parameter, such as `next`, `from`, or `view`.
-   **Paths that come from content** are in the language of the
    instance: page paths that admins choose, such as `/ueber-uns`,
    and slugs generated from titles, such as
    `2027-01-16-weihnachtskneipe`. They are written in ASCII: `ä`, `ö`,
    and `ü` become `ae`, `oe`, and `ue`, `ß` becomes `ss`, and other
    characters become hyphens.

### Addresses below a page

A block may answer addresses below the page it is placed on, such as
the event calendar block on `/events` answering
`/events/2027-01-16-weihnachtskneipe` with the event's page.
The page router first looks for a page with the full path; if there is
none, it asks the blocks of the nearest page above whether they answer
the rest. Only blocks of the website feature do this; plugin blocks never
answer addresses, so plugins still cannot claim public URLs. The sub-page
uses the template and the access rules of its page, and the block
supplies its title, content, and metadata.

This is deferred: the events block (ADR 023) lists dates without links,
and every address below a page answers like a missing one.

### Return address of the login

`next` in `/app/login?next=<path>` is a path of the site from its root,
with its query, such as `/app/people` or `/ueber-uns?view=preview`. It is
never relative to `/app/`, so public pages and pages of the app use the
same form. After the login, and at once for someone who is logged in
already, the app shows its own addresses in place and loads every other
one as a page.

Only paths of the same site are followed. The app leads to the overview
instead when `next` does not start with exactly one `/`, contains a
backslash or a control character, resolves to a path that starts with
`//`, or names the login itself. It checks this where it follows the
address, not only where it reads it.

### Missing and restricted content

A missing address and content the visitor may not see answer the same
way, whether it is a page, an event, a person, or anything else a block
resolves. The answer is status `404` in the public site's design:

-   **Not logged in:** "Seite nicht gefunden" with the note that the
    page may be visible only to members, and a button to
    `/app/login?next=<path>` that returns to the same address after the
    login (ADR 030).
-   **Logged in:** a plain "Seite nicht gefunden".

The answer never reveals whether something exists at the address. It is
sent with `Cache-Control: private, no-store` and `noindex`. Features
resolving content only say that nothing is visible to the viewer; the
page router renders the answer. A `403` was rejected because it tells
anyone that something exists at an address, such as an internal event
or a person; the note on the `404` covers members who follow a link
while logged out. A redirect to the login was rejected because it
leaves the public site without explanation.

## Implementation Notes

-   The Website feature answers every public path through `WebsiteHtmlEntry`
    once the setup is finished. Before that, and at `/` until a homepage
    is chosen, a placeholder page stands in. Installation does not
    provision a homepage yet.
-   Every page has exactly one `h1`: its title, or the heading of a hero
    that is the first block, which then replaces the title. Blocks head
    themselves with `h2`, and the cards below such a heading with `h3`.
-   Images have `width`, `height`, `srcset`, and `sizes`, and load lazily
    except in the first block. Their addresses are described in ADR 041.
-   Public pages load no JavaScript. Their style sheet is
    `/content/website/public.css` (ADR 041). It holds the layout of the
    blocks and no colours of its own: they come from the design tokens of
    `/app/public-site.css`, which it is loaded after.
-   `/<slug>?view=preview` renders the latest saved revision for holders
    of `website.edit`, also of a page that was never published. It is sent
    with `Cache-Control: private, no-store` and `noindex`, carries a note
    that it is a preview, and shows a note in the place of a block that
    cannot be rendered. Without the permission it answers exactly like a
    missing page. The homepage is previewed at its slug; `/` ignores the
    parameter.
-   Pages are sent with `Cache-Control: private, no-cache`, so a
    publication is visible at once. They are never `public`: blocks such
    as the events block show what the principal of the request may see.
    The slug of the homepage answers
    with a temporary redirect to `/`.
-   `POST` to the address of a page sends a message with its contact form
    (ADR 023), only if the published revision has one. Every other
    `POST` answers `405`. The request needs an Origin of the instance
    like the API (ADR 030), else it answers `403`. A success redirects
    with `303` to `?sent=<block>`, which shows a thank-you, so reloading
    does not send again. Refused values answer `422`, too many messages
    `429`, and a mail that fails `503`, each with the page and the form
    as it was filled in, `no-store` and `noindex`.
-   Serve the React application at `/app/`, reserve `/api/` for the
    PHP API, `/content/` for delivered content (ADR 041), `/feeds/`
    for calendar feeds, and `/dav/` for apps that sync contacts or the
    calendar (ADR 046) or open the Dateiablage as a drive (ADR 052),
    each with its own front controller. Route remaining requests through the public page resolver.
-   Return correct HTTP status codes for published, unpublished,
    redirected, and missing pages; restricted content answers like
    missing content.
-   The canonical URL, `og:url`, and the sitemap use the main address of
    the association settings, the first instance origin (ADR 030), never
    the `Host` header. Without a main address pages carry neither URL,
    `/sitemap.xml` answers `404`, and `/robots.txt` names no sitemap.
-   The document title is the search title as written, or else the title
    of the page with the name of the association. A shared link shows the
    social title, else the search title, else the title of the page, and
    the social description, else the description. `og:image` is the
    absolute URL of the social image, so it needs the main address.
    Previews carry none of this metadata.
-   PHP answers `/robots.txt` and `/sitemap.xml`; a file of that name in
    `public/` would shadow them. `lastmod` is when the published revision
    was saved. The names contain a dot, so no page can have them.
-   The header names the site and holds the menu: the navigation and a
    button to `/app/login`. On a phone it stays in view, and a `details`
    element opens the menu below it, without JavaScript. The entry of the current page carries
    `aria-current="page"`. If the navigation cannot be read, the page
    is shown without it.
-   Filter sitemap entries by publication state, access policy, and
    indexing choice.
-   Link `/content/appearance/theme.css` and `/app/public-site.css` in
    every page PHP renders, including the update notice (ADR 018). Both
    are served without a login or the database.
-   Keep instance-level site identity and shared template metadata
    separate from page-revision metadata.

## Security Considerations

Enforce page access in PHP before rendering restricted content. A
`noindex` directive does not provide access control. Authenticated
previews must check permissions on every request and must not be
cacheable as public pages. Escape page attributes in their output
context, and do not accept arbitrary HTML head fragments from page
content.

## Open Questions

-   [ ] Which core blocks belong in the first release (ADR 023)? The SEO
    attributes of the first version are the search title, description,
    social title, social description, social image, and indexing choice.
-   [x] What page-level HTTP behavior should be used for restricted
    pages for users who are not signed in? A `404` page in the public
    design with a hint and a login button (see Missing and restricted
    content).

## References

-   002_frontend_technology_stack.md
-   004_api_and_backend_for_frontend.md
-   005_shared_hosting_deployment_architecture.md
-   022_page_content_and_revision_lifecycle.md
-   023_block_type_and_plugin_extension_contract.md
-   034_design_system.md
-   041_content_delivery_entry.md
-   [Google sitemap overview](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview)
-   [Google supported meta tags](https://developers.google.com/search/docs/crawling-indexing/special-tags)

## Revision History

  Date        Change              Author
  ----------  ------------------  -------------------
  2026-12-31  Open files as drive Project stakeholders
  2026-12-30  Sync calendars too  Project stakeholders
  2026-12-29  Move login to menu  Project stakeholders
  2026-12-29  Share the theme     Project stakeholders
  2026-12-29  Add social image    Project stakeholders
  2026-12-29  Share design tokens Project stakeholders
  2026-12-29  Settle the headings Project stakeholders
  2026-12-29  Record SEO, sitemap Project stakeholders
  2026-12-29  Defer subpaths      Project stakeholders
  2026-12-29  Take contact posts  Project stakeholders
  2026-12-29  Rename to Website   Project stakeholders
  2026-12-29  Define login return Project stakeholders
  2026-12-29  Record the preview  Project stakeholders
  2026-12-29  Record first pages  Project stakeholders
  2026-12-23  Reserve /dav/       Project stakeholders
  2026-12-22  Reserve /content/   Project stakeholders
  2026-12-22  404 for restricted  Project stakeholders
  2026-12-22  Block subpaths      Project stakeholders
  2026-12-22  Reserve /feeds/     Project stakeholders
  2026-12-22  Set path language   Project stakeholders
  2026-12-21  Restrict with 403   Project stakeholders
  2026-12-20  Postpone SEO fields Project stakeholders
  2026-12-20  Reserve /media/     Project stakeholders
  2026-12-06  Initial proposal    Project stakeholders
