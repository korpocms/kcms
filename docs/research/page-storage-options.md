# Public Page Storage Options

Research note for the CMS public-page design discussion. Checked 2026-12-06.

## WordPress

WordPress stores authored pages in its database. Pages are a post type in the shared `wp_posts` table, distinguished by `post_type`; the post record carries fields such as title, content, status, and slug. The WordPress `wp_insert_post()` API writes those fields to the database. Per-page and other post metadata is stored through the Metadata API, normally in `wp_postmeta`.

- [WordPress post types](https://developer.wordpress.org/themes/classic-themes/basics/post-types/) — pages and posts share `wp_posts`, distinguished by `post_type`.
- [`wp_insert_post()`](https://developer.wordpress.org/reference/functions/wp_insert_post/) — post/page data includes `post_content`, `post_status`, `post_type`, and `post_name` (slug), and is inserted or updated in the database.
- [WordPress Metadata API](https://developer.wordpress.org/apis/metadata/) — `wp_postmeta` stores key/value metadata for pages, posts, and other post types.
- [WordPress Pages REST reference](https://developer.wordpress.org/rest-api/reference/pages/) — a page resource exposes fields including `slug` and `content`.

WordPress also uses the filesystem for executable code, themes, plugins, and uploaded files. Its own backup guide treats files and the database as separate parts of a site. In addition, WordPress supports page caching: cache plugins can save rendered posts/pages as static files, so eligible requests can be served without rebuilding the page on every request.

- [WordPress backup guide: files](https://developer.wordpress.org/advanced-administration/security/backup/files/) — distinguishes files in the web directory from the separate database system.
- [WordPress cache guidance](https://developer.wordpress.org/advanced-administration/performance/cache/) — describes serving cached static page files and using object/page cache layers.
- [WordPress cache configuration](https://developer.wordpress.org/advanced-administration/wordpress/wp-config/) — distinguishes full page cache, object cache, opcode cache, and browser/CDN cache.

This is a relevant precedent for a hybrid: database records remain the editable source of truth; filesystem or proxy caches may hold generated HTML as a disposable optimization.

## Database lookup versus filesystem lookup

There is no useful universal speed winner without specifying the hosting topology, cache state, request path, and workload.

- A database lookup by a unique page slug or ID can use an index. With MySQL/InnoDB, frequently accessed table and index pages may be served from the in-memory buffer pool without disk I/O. A cold cache, a remote database connection, an unindexed lookup, or expensive joins/serialization can add latency.
- A filesystem lookup can avoid SQL and may benefit from the operating system's filesystem page cache. It still needs path resolution, file access, and often JSON parsing. Many small files, path/index management, storage on a network filesystem, or filesystem permission constraints can change the result.
- A full-page cache hit can be faster than either source lookup because it serves already-rendered HTML and can avoid the PHP/database path altogether. It adds invalidation and cache-key requirements, especially when page output depends on plugin state, theme assets, locale, or request-specific data.

MySQL's own docs explain the buffer pool and recommend measuring performance against the actual workload rather than inferring it from storage medium alone:

- [InnoDB buffer pool](https://dev.mysql.com/doc/refman/8.0/en/innodb-buffer-pool.html) — caches table and index data in memory.
- [Optimizing InnoDB disk I/O](https://dev.mysql.com/doc/refman/8.0/en/optimizing-innodb-diskio.html) — repeated accesses to cached table data can avoid disk I/O.
- [Buffer-pool scan behavior](https://dev.mysql.com/doc/refman/8.0/en/innodb-performance-midpoint_insertion.html) — notes hardware, data, and workload affect outcomes and calls for benchmarking performance-critical changes.

PHP OPcache is a separate concern: it caches compiled PHP bytecode, not arbitrary page JSON or generated HTML. It should not be confused with a content cache.

- [PHP OPcache](https://www.php.net/manual/en/book.opcache.php)

## Options for this CMS

### A. Database as source of truth

Store each page's identity (including its slug), publication state, SEO fields, block tree, and revision records in the relational database. Look up a page by its normalized, unique slug; render the selected published revision to HTML.

**Strengths:** natural fit for page lists, slug uniqueness, draft/published state, audit history, user attribution, transactions, and backups already designed around the database.

**Costs:** each uncached request has a PHP/database path and the renderer must run. A page cache can be added later without changing the authoritative model.

### B. Files as source of truth

Store one structured document per page in persistent storage. The document may include slug, metadata, tree, and revisions or refer to separate revision files.

**Strengths:** directly inspectable/exportable documents; no query needed to read a known path.

**Costs:** the application must own indexing/routing, uniqueness, locking, atomic writes, validation, concurrent updates, backups, audit/revision links, and recovery from partial updates. Looking up an arbitrary slug still needs a route index or directory scan. The ADR's protected persistent storage is a plausible location, but it does not itself solve these content-management concerns.

### C. Database source plus generated HTML cache

Keep page records and revisions in the database. On publication or first request, render the published tree and save/serve the result as a cache file, or use a web-server/reverse-proxy/CDN page cache. Invalidate or version the cached output when the published revision or any rendering dependency changes.

**Strengths:** keeps transactional editing and audit history while allowing repeat visitor requests to skip page rendering and possibly database access. This resembles WordPress's source-data plus page-cache approach.

**Costs:** cache invalidation and variation rules; cache must remain disposable and regenerable, never the canonical page data. Dynamic or personalized blocks may need exclusions or carefully scoped cache keys.

### D. Plugin-owned route plus database-backed page content

Plugins can register dynamic routes for feature-owned views, while admins' authored pages remain database entities with slugs and block trees. A page may embed plugin-provided blocks without surrendering ownership of the page URL to that plugin.

This separates two concepts that are easy to conflate: **who owns a URL/page record** and **which plugin supplies a block or dynamic feature rendered at that URL**.

## Initial implication

For the currently discussed authored block pages, database-backed page records are the simplest fit for the agreed revision/audit model. Filesystem page storage is viable but has to recreate much of the indexing, locking, revision, and transactional behavior the database already provides. The performance question should be handled with a benchmark on the target deployment profile if it becomes material; it does not require choosing files as the source of truth now. If public traffic later warrants it, add a generated HTML/page cache as a separate layer.

## Legacy public header comparison

The legacy [`header.php`](https://raw.githubusercontent.com/domenik-graphmasters/kcms/refs/heads/main/vendor/vcms/layout/header.php) emits:

- Page title, meta description, canonical URL, robots directives, Open Graph title/URL/image/description/type/site name, and a Facebook app ID.
- Site-level business contact fields (street, locality, postal code, and country).
- A `keywords` meta tag and `noarchive` robots directive.
- An extension hook that emits arbitrary module-provided header strings, plus site-wide styles/scripts and the navigation/header shell.

Compared with the proposed typed SEO attributes, there is substantial overlap: page title, description, canonical URL, robots behavior, and social-sharing metadata are already present. The new design can retain the useful intent while separating page-level fields from site-wide organization/contact settings and template assets. Canonical URL can be generated from the page's current slug. The legacy `keywords` field should not be carried forward as a core SEO field for Google: Google says it does not use the keywords meta tag for indexing or ranking. Google's current robots documentation also says `noarchive` is no longer used because cached links are no longer shown in Google Search.

Arbitrary header strings are a broad extension point rather than a typed SEO model. The new model can keep its core page fields defined and validated, while plugin code contributes metadata through an explicit rendering/registration API if that becomes necessary. The legacy header also confirms that global page chrome and asset loading were coupled to the shared layout; in the new design, those belong to the instance template rather than each page's block tree.

- [Legacy header.php](https://raw.githubusercontent.com/domenik-graphmasters/kcms/refs/heads/main/vendor/vcms/layout/header.php)
- [Google on the keywords meta tag](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google robots meta tag reference, including historical `noarchive`](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag)

## XML sitemap purpose

An XML sitemap is a machine-readable list of a site's canonical public URLs, optionally including useful update metadata such as `lastmod`. Search engines can use it to discover URLs and schedule crawling. It does not guarantee crawling or indexing and does not directly improve ranking. Google says it is particularly useful for new sites with few external links, larger or more complex sites, and sites with content that is not easy to discover through ordinary links. For a small, well-linked site it may not be necessary, but it is a low-complexity CMS feature once page publication and indexability are modeled.

For this CMS, a generated `/sitemap.xml` can include published, indexable page URLs and their last meaningful published-change time; exclude unpublished and `noindex` pages and redirect aliases. The endpoint can be generated from the page registry rather than stored as content. The sitemap's URL can also be declared in `robots.txt`.

- [Google sitemap overview](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview)
- [Google sitemap build and submission guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google guidance on `lastmod`](https://developers.google.com/search/docs/crawling-indexing/troubleshoot-crawling-errors)
