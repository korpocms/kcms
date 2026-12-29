# Block-Based Public Page Editor

## Problem to Solve

Every instance needs public pages that are easy for its community to
create and maintain, and those pages need to be discoverable by search
engines. The inherited implementation already had configurable content
blocks, but page authors could not arrange them into flexible layouts.
The product needs a straightforward editing experience that lets
instance administrators assemble pages from reusable blocks, while
ensuring page content and metadata are available in the initial response
for visitors and search engines.

## Success

## Proposed Solution

## Solution Details

### Admins build pages from movable, nestable blocks

Page authors can add, configure, reorder, and move blocks into layout
containers. Blocks define which child blocks are allowed, so layouts
remain valid. The editor provides page-level settings when no block is
selected.

### Every instance has an editable homepage

Each instance has exactly one selected homepage at `/`. Installation
provides a basic published homepage that administrators can edit and
replace with another published page.

### Administrators control page URLs and navigation

Administrators create pages with unique, flat URLs. When a page URL
changes, the previous URL can remain as an explicit redirect alias;
administrators can review and remove aliases. A primary navigation can
link to CMS pages or external URLs, with ordering and nesting. Visitors
only see links to pages they can access.

### Authors can review and publish named revisions

Saving creates an attributable page revision. Authors can add an
optional title or comment; the revision history also shows its author,
date, and a concise generated summary of the changes. Administrators
can compare a revision with the published page, restore an older
revision as a new revision, and publish any saved revision. Publishing
records who published it, when, and which revision was replaced.

Revisions are retained by default. An administrator with the required
permission can permanently delete individual revisions, except the
currently published revision. Page removal starts by unpublishing it;
permanent deletion is a separate action that offers a downloadable
backup of the page's revisions, SEO data, and referenced media.

### Page editing is exclusive while an editor is active

Only one person edits a page at a time. Other users can view it but
cannot edit while the page is locked. The active editor renews the lock;
an abandoned lock expires after one hour without renewal.

### Page access and unpublished previews follow instance permissions

Administrators can make a page public, available to signed-in users, or
available to selected user groups. Page access changes take effect
immediately and are recorded. Separate permissions control editing,
publishing, deletion, and previewing unpublished revisions. Preview
access always requires an account; administrators choose which users or
groups may preview.

### Plugins contribute reusable blocks

Plugins can provide blocks for administrators to use when composing CMS
pages. Plugins do not create public pages or claim public URLs. If a
plugin is disabled or unavailable, administrators see which pages are
affected in the plugin overview and a warning during disablement. Saved
page content is retained; unavailable blocks are identified in the
editor and omitted from public output.

### SEO settings are defined per page

The editor provides a defined set of page SEO settings: search title,
description, social title, social description, social image, and an
indexing choice. The canonical URL follows the page's current URL.
There are no user-defined SEO fields or arbitrary HTML head tags.
Instance identity and business contact information are configured at
the instance level.

The instance provides an XML sitemap containing published, indexable
pages. Unpublished, restricted, and `noindex` pages are excluded.

### Recoverable block failures leave the rest of the page available

If an individual block fails to render, the system records the error,
omits that block from the public page, and reports the failure in the
editor preview. A recoverable block error does not make the entire page
unavailable.

## Alternative Solutions Considered

### Include the full Gutenberg editor

The product will provide a smaller, purpose-built block editor rather
than include the complete Gutenberg editing experience. The required
capability is a focused editor for this product's page model, layout
rules, permissions, and revisions. The existing block implementation
also offers a useful starting point for the initial block set.

## Scope

This PRD covers authoring and managing instance-owned public pages with
reusable core and plugin blocks, flexible layouts, SEO settings,
revisions, access controls, and previews.

Plugins do not own public pages or routes. The product does not include
the full Gutenberg editor or arbitrary SEO metadata fields.

### First version

The first version lets administrators build simple pages:

- **Pages:** a list of all pages with their status: draft, published, or
  unpublished changes. Creating a page asks for its title and address;
  the address is suggested from the title.
- **Editor:** the page shows its blocks as a short list: the type of each
  block and its first text, and a mark where something is wrong. Blocks are
  reordered by dragging or from their menu, which also removes them after a
  question. The fields of one block open beside the list, or over it in a
  narrow window; what is typed there is saved with the page. All of this
  works by pointer, touch, and keyboard.
  The page is laid out like the settings: title and address, blocks, and
  search and sharing each form a section, and withdrawing or deleting the
  page sits in a "Gefahrenbereich" at the end.
- **Blocks:** a text with an optional heading; an opener ("Aufmacher")
  with heading, text, up to two buttons, and an image in one of three
  layouts; an image with text beside it; a gallery whose layout follows
  the number of images; and image cards. A page always has exactly one
  main heading: the heading of an opener at the start replaces the title
  of the page.
- **Blocks for facts and voices:** features ("Merkmale") with an icon from
  a fixed choice, beside the text or as cards; a list with check marks,
  with an optional button and image; a timeline whose dates are free text,
  such as "Mai 1949"; large numbers with what they count; quotes with a name
  and an optional addition, such as an office; and frequent questions whose answers open on demand, with an
  optional image.
- **Backgrounds:** the author chooses the background of every block: light,
  tinted, the colour of the association, or automatic, which sets a block
  off from the one above it. New blocks are automatic.
- **Images:** every image field opens the same picker, which offers the
  images of the website and uploads new ones. The editor asks for a
  description of each image unless it is marked as decorative. An image
  that the latest or the published version of a page shows cannot be
  deleted; the picker names the pages.
- **Links:** a button leads to a page of the website or to a web, mail,
  or phone address. Links to pages that are not published are left out.
- **Events:** a block shows the next events with date, time, title, and
  place; the author chooses how many. Visitors see public events, members
  with the permission also internal ones. A cancelled event stays in the
  list, marked as cancelled. Without upcoming events, a short friendly
  text stands in.
- **Saving and publishing:** saving never changes what visitors see. A
  preview in a new tab shows the last saved state. Pages can be published
  and taken back, and deleted while they are not published.
- **Two editors:** whoever saves second is told that the page has changed
  and keeps their text on screen, instead of a lock on the page.
- **Permissions:** one for editing, which includes previewing and
  deleting, and one for publishing. All published pages are public.
  Whatever visitors see at once needs the permission to publish: the
  navigation, the settings of the site, and the address of a published
  page.
- **Navigation:** a flat, ordered list in the header of every public page.
  An entry has a text and leads to a page or to an external https address.
  Changes show as soon as they are saved. Visitors do not see entries to
  pages that are not published. On a phone the entries are in a menu that
  opens from the bar at the top; the name of the site stays visible.
- **Login:** a button beside the navigation leads to the login of the app.
- **Settings of the site:** the homepage, chosen among the published pages,
  and the address that gets the messages of the contact form. Once a
  homepage is chosen there always is one; until then `/` shows a
  placeholder.
- **Address of a page:** it can change at any time. The old address then
  leads nowhere, and the editor says so before a published page moves.
- **Search and sharing:** search title, description, social title, social
  description, social image, and whether search engines may list the page. They belong to
  the revision, so they show once it is published. The site offers a
  sitemap of its published, indexable pages.
- **Contact form:** visitors write to the association with their name,
  e-mail address, message, and, if they like, phone number. The message
  arrives as an e-mail at the contact address of the website, and a reply
  goes to the visitor. KCMS stores no message. The block has an optional
  heading, text, and privacy notice at the form. A wrong entry is
  explained at its field and nothing typed is lost. Messages that look
  like spam are dropped with the same thank-you, and only a few messages
  per hour are accepted. Visitors never see the contact address. Without
  a contact address or mail settings the form is left out, and the
  preview says why.

Later versions add nested layouts, further blocks, pages of single
events, redirects from old addresses, nested navigation entries, the
revision history, locks, page access, and plugin
blocks.

## Deferred to TDD

The technical architecture and implementation contracts are documented
in the related ADRs:

- [ADR 021 — Public Page Rendering and SEO](../architecture/adr/021_public_page_rendering_and_seo.md)
- [ADR 022 — Page Content and Revision Lifecycle](../architecture/adr/022_page_content_and_revision_lifecycle.md)
- [ADR 023 — Block Type and Plugin Extension Contract](../architecture/adr/023_block_type_and_plugin_extension_contract.md)

Technical design still needs to settle the block manifest and registry
interfaces, the initial core block set, the editor's detailed
interaction design, renderer and asset integration, change-summary
generation, and per-page deletion archive format. The ADRs also record
open questions about redirect aliases when a page is permanently
deleted.
