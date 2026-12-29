# ADR 022: Page Content and Revision Lifecycle

-   **Number:** 022
-   **Status:** Proposed
-   **Date:** 2026-12-06
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [020_backup_and_restore_strategy.md](./020_backup_and_restore_strategy.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md)

## Context

Administrators need to create public pages from configurable blocks,
arrange those blocks into layouts, preview changes, and decide which
saved version is public. Page changes need an attributable history that
can be inspected and restored. The model must also support a required
homepage, SEO settings, access restrictions, and shared-hosting
deployment.

## Decision Drivers

-   Keep one canonical structured representation of each saved page.
-   Support layout containers and nested block trees.
-   Make each published page version explicit and attributable.
-   Keep page records and revisions transactionally consistent.
-   Provide recovery and audit history without storing rendered HTML as
    a second page representation.
-   Put page data in the database and uploaded media in persistent
    storage.

## Considered Options

### Option 1: Structured page tree in the database

Store each saved page revision as structured JSON containing the block
tree and page-level SEO attributes. Store page identity and the selected
published revision separately.

**Advantages:**

-   The tree is the canonical content representation.
-   Revisions, authorship, publication state, and page identity fit
    relational records and transactions.
-   The server can validate and render the same stored structure.

**Disadvantages:**

-   The application must define revision, migration, and validation
    behavior.
-   The entire tree is saved as a revision snapshot rather than as
    independently versioned block records.

### Option 2: Page documents in persistent files

Store each page and its revision history in files under the installation
storage tree.

**Advantages:**

-   Page documents are directly inspectable and portable as files.

**Disadvantages:**

-   The application must implement indexing, slug uniqueness, locking,
    revisions, transactions, and audit history around files.
-   Database-backed page lists and publication pointers require a second
    source of truth or a separate index.

### Option 3: Structured data plus saved block HTML

Store block attributes and a generated HTML copy for static blocks, then
use server rendering for dynamic blocks.

**Advantages:**

-   Static output can be served without invoking every block renderer.

**Disadvantages:**

-   The saved HTML and structured attributes can drift apart.
-   Changes to block markup require compatibility and regeneration
    rules.

## Decision

Store page identity and page revisions in the relational database. Store
uploaded media and other files in the persistent storage area described
by ADR 019. Page content uses a structured JSON tree; saved HTML is not
part of the canonical page representation.

A page record has a stable ID and a unique current flat URL slug. Each
page revision is an immutable snapshot containing the block tree and
page-level SEO attributes. Instance-level site identity remains outside
the page revision. The page record identifies the single published
revision with a nullable published-revision reference. A relational
constraint should ensure that the referenced revision belongs to the
same page. A page may be unpublished; the instance homepage may not be
unset.

Each explicit save creates a revision with author, timestamp, an
automatically generated concise change summary, and optional title and
comment. Background autosaves are temporary and do not create permanent
revisions. Editing starts from the latest saved revision. Any saved
revision can be selected for publication. Restoring an older revision
creates a new revision with that content rather than rewriting history.

Publication changes the page's published-revision reference in a
transaction and appends a publication event recording the actor, time,
and previous and new revisions. The current published pointer is the
authoritative source for public content.

Revision history is retained without automatic pruning. An authorized
administrator may permanently delete an individual revision, except for
the currently published revision. Deleting a revision removes its
content but leaves an audit event recording who deleted it, when, and
which revision was removed. Page removal is a separate lifecycle: first
unpublish the page; permanent deletion offers a downloadable archive
containing its revisions, SEO data, and referenced media.

Every installation is provisioned with a basic published homepage as a
normal editable page. Exactly one published page is selected as the
homepage at `/`. Admins can replace it with another published page. Its
normal slug redirects to `/` while it is selected as the homepage.

Page slugs are flat and unique within an instance. A slug change creates
a database-backed permanent redirect alias from the old path to the
page. Admins can inspect and remove aliases. Aliases resolve only while
their target page is published. Unpublished pages return a real 404 and
are omitted from navigation and the sitemap.

Page access can be public, available to signed-in users, or restricted
to selected groups. Access-policy changes take effect immediately and
are recorded in the audit history. Access policy is separate from the
page-revision payload. Restricted pages are omitted from the public
sitemap, and navigation links are shown only to users with access.

Page editing, publishing, permanent page deletion, and unpublished
preview are distinct permissions assignable to users or groups by the
instance administrator. Editing a page acquires an exclusive page-wide
lease. Other editors see the page as read-only while the lease is held.
The editor renews the lease while active; it expires after one hour
without renewal. Unpublished revision previews require an account and
the preview permission, and are rendered by the PHP renderer defined in
ADR 021.

The site has one explicitly configured primary navigation. It may
contain links to CMS pages and external URLs, with ordering and nesting.
Navigation configuration is separate from page content.

## Rationale

The database already provides the identity, transaction, audit, and
backup foundations required by page revisions and publication. A
structured tree keeps the page's source data separate from its rendered
HTML. Files remain appropriate for uploaded media, while page revisions
remain queryable and attributable in the database.

## Consequences

### Positive Consequences

-   Each page has one canonical structured content model.
-   The published revision is explicit and constrained to its page.
-   Page history supports attribution, comparison, restoration, and
    audit of publication and deletion events.
-   Slug redirects and homepage selection are explicit database state.
-   Page content and assets fit the existing database-plus-storage
    backup model.

### Negative Consequences / Trade-offs

-   Full snapshots use more database storage than diffs alone.
-   Long-term revision retention increases database size until an admin
    deletes old revisions or a page.
-   Page-wide edit leases require renewal and recovery behavior.
-   Permanent deletion must coordinate page data, redirect aliases, and
    referenced media.

### Neutral Consequences

-   Rendered HTML caching can be added later as a disposable cache.
-   Block instance structure and compatibility are specified by ADR
    023.

## Implementation Notes

-   The tables are `website_page`, `website_revision`, `website_navigation`,
    and `website_settings`, which holds the selected homepage and the
    recipient of the contact form. The foreign key of the published
    revision covers the page ID too, so it is always a revision of the
    same page. Revisions are numbered per page, and the unique number
    lets only one of two simultaneous saves succeed. `website_settings`
    also holds the contact address and the key of the contact form, and
    `website_form_submission` counts its messages (ADR 023).
-   The block tree is a JSON list of
    `{"id", "type", "attributes", "children"}`. `children` is always
    empty until blocks can be nested.
-   Page images are rows of `website_media` and files in the storage
    (ADR 019) below `core/website/`. An upload is always re-encoded, so
    it carries no metadata and no foreign content: as PNG if it has
    transparency, otherwise as JPEG. Three sizes are kept, at most 480,
    960, and 1920 pixels on the longer side.
-   Blocks refer to images and pages by ID. Saving checks that they
    exist. An image used by the latest or the published revision of a
    page cannot be deleted; an older revision may refer to an image that
    is gone, which rendering leaves out.
-   The first version of the editor covers part of this decision:
    -   **Saving:** each save appends a revision and names the revision
        it is based on. If another one was saved since, the save is
        refused and the editor keeps the changes on screen. This stands
        in for the edit lease.
    -   **Publishing:** the API publishes any saved revision; the editor
        offers the latest one. Publishing and unpublishing are written to
        the log, not yet to an audit history.
    -   **Deleting:** only an unpublished page can be deleted, with all
        its revisions and without an archive. The homepage can be neither
        unpublished nor deleted.
    -   **Changing a slug:** the old address answers `404` at once, and
        the editor says so before a published page moves. Redirect
        aliases are deferred.
    -   **Homepage:** any published page can be selected. Until the first
        one is, there is none; afterwards it can only be replaced.
    -   **Navigation:** a flat list of at most 50 entries, each leading to
        a page or an external `https` address. It is replaced as a whole
        and takes effect immediately; the last save wins. The entry of an
        unpublished page is kept but not shown to visitors, and an entry
        is removed with its page.
    -   **SEO attributes:** the `seo` column of a revision holds the search
        title, description, social title, social description,
        social image, and indexing choice (ADR 021). The image counts as
        used by its page like those of the blocks. A save that names none keeps those of
        the latest revision.
    -   **Permissions:** `website.edit` covers creating, editing,
        previewing, deleting, and changing the slug of an unpublished
        page, and `website.publish`, which includes it, publishing,
        unpublishing, the slug of a published page, the navigation, and
        the settings. A new installation grants neither to
        a group (ADR 047).
    -   **Not there yet:** the revision history with authors, summaries,
        comments, comparison, and restoring; deleting single revisions;
        edit leases; redirect aliases; nested navigation entries;
        an audit history; and access policies.
-   Keep the published revision reference on the page identity record;
    do not put a `published` flag on every revision.
-   Use a database foreign-key constraint to prevent a page from
    pointing to a revision belonging to another page.
-   A change summary should be generated from the structured revision
    diff; an author's optional note remains separate.
-   Record slug changes, access-policy changes, publication changes,
    revision deletions, and page deletion in the audit history.
-   Any operation that would leave the instance without a selected
    homepage must select a replacement published page in the same
    operation.
-   The deletion archive is an export of page data and referenced assets;
    it is separate from routine instance backups.

## Security Considerations

Enforce page permissions in PHP, not in the editor UI. Check access
policy before rendering content. Unpublished previews must not be
publicly accessible or cached as public responses. Validate redirect
aliases and prevent path traversal or external redirect targets.

## Open Questions

-   [x] Should navigation configuration have its own revision and
    publishing history, or take effect immediately with an audit event?
    It takes effect immediately, without a history of its own. The
    change is written to the log until there is an audit history.
-   [ ] What happens to redirect aliases when their target page is
    permanently deleted: remove them, retain them as inactive records,
    or include an admin reassignment step?
    Postponed until work on the public site starts.
-   [ ] What export format should the per-page deletion archive use?
    Postponed until work on the public site starts.
-   [ ] What does a page contain before the block-based editor exists
    (ADR 023), and how does that content become blocks later?
    Postponed until work on the public site starts.

## References

-   007_database_schema_and_migrations.md
-   019_persistent_installation_storage.md
-   020_backup_and_restore_strategy.md
-   021_public_page_rendering_and_seo.md
-   023_block_type_and_plugin_extension_contract.md

## Revision History

  Date        Change              Author
  ----------  ------------------  -------------------
  2026-12-29  Add social image    Project stakeholders
  2026-12-29  Record page images  Project stakeholders
  2026-12-29  Record site settings Project stakeholders
  2026-12-29  Add contact tables  Project stakeholders
  2026-12-29  Rename to Website   Project stakeholders
  2026-12-29  Record first editor Project stakeholders
  2026-12-29  Record the tables   Project stakeholders
  2026-12-21  Postpone the rest   Project stakeholders
  2026-12-20  Ask about content   Project stakeholders
  2026-12-06  Initial proposal    Project stakeholders
