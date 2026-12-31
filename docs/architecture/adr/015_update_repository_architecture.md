# ADR 015: Update Repository Architecture

-   **Number:** 015
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md)

**Plugin parts deferred:** The implementation of the plugin parts of
this decision was removed on 2026-12-21. They return once the plugin
boundary is redesigned for typed failures instead of exceptions. The
parts for the core stay as described.

## Context

Each installation should be able to check one or more update sources and
fetch deployable archives. The initial repository can be a simple
website serving machine-readable metadata and package files.
Administrators should be able to add additional sources.

## Decision Drivers

-   Support an official repository and organization-specific
    repositories.
-   Keep repository hosting simple.
-   Allow installations to discover available versions programmatically.
-   Separate repository configuration from the updater implementation.

## Considered Options

### Option 1: Static HTTP repository with manifest

Serve a machine-readable index and package archives over HTTPS.

**Advantages:**

-   Easy to host on static web infrastructure.
-   Simple client implementation.

**Disadvantages:**

-   Requires a defined metadata schema and caching/version policy.

### Option 2: Repository-specific API service

Run a dedicated service for package discovery and delivery.

**Advantages:**

-   Can support richer search and access control.

**Disadvantages:**

-   More operational complexity than required initially.

### Option 3: HTML page scraping

Parse a human-facing downloads page.

**Advantages:**

-   Easy to publish manually.

**Disadvantages:**

-   Fragile, ambiguous, and unsuitable as a machine interface.

## Decision

Use an HTTP-based repository format with machine-readable metadata and
downloadable package archives. An installation can configure multiple
repository sources. The repository may initially be a static website;
HTML scraping is not part of the protocol.

A repository consists only of static files. All logic for building the
index lives in the publisher's tooling and all logic for reading it in
the updater, so any static file host can serve a repository. Each
repository belongs to one publisher.

The repository index is a single file that lists every package version
the publisher offers. It contains at least:

-   A sequence value that increases with every publication.
-   For each package version: package identity, type, version,
    manifest format (ADR 010), compatibility requirements, archive
    location, archive size, and the SHA-256 digest of the archive.
    Installations show a package that needs a newer CMS before
    downloading it.

The index is signed as defined in ADR 016.

### Unknown fields

Installations ignore fields of the index that they do not know: in the
index itself, in a package entry, and in `provides`. Missing required
fields and invalid values of known fields still reject the whole index.

All installations read the same index, and an installation can only
learn a new field by updating through it. If a new field made older
installations reject the index, they could no longer update at all. The
publisher can therefore add optional information, such as release notes
or a security marker, without a new index format. A change that older
installations must not ignore needs a new value of `format`.

Three limits remain:

-   The signature envelope and its certificate allow no unknown fields.
    They decide whether the index is trusted at all (ADR 016).
-   The signature covers the raw bytes of the index, unknown fields
    included, and is verified before the index is parsed.
-   The index may be nested at most 32 levels deep, values included.

The publisher's tooling stays strict and rejects unknown fields in its
release records, because there an unknown field is a mistake.

### Packages are bound to their source

Several sources may list the same package ID. The updater never picks
between them on its own:

-   An installed plugin is bound to the source it was installed from.
    Its updates come only from that source, whatever other sources
    offer, so adding or compromising another source cannot take over an
    installed plugin.
-   When the catalogue lists an ID from several sources, administrators
    see each entry with its publisher and choose one. An ID can be
    installed only once, because it determines table and route prefixes
    (ADRs 008 and 011).
-   Moving a plugin to another source is an explicit administrator
    action that shows both publishers.
-   The core package is taken only from the official repository, whose
    key the installer contains (ADR 025).

### Official repository

The project publishes its packages through the GitHub organization of
the source code, `korpocms/kcms`:

-   **Location:** GitHub Pages serves the official repository at
    `https://korpocms.github.io/kcms/`. Its name in the index and in
    the source configuration is `kcms-official`. The Pages source is
    "GitHub Actions"; there is no `gh-pages` branch.
-   **Release records:** The authoritative copy of the index entries
    (ADR 016) lives on the orphan branch `release-records` of
    `korpocms/kcms`. Only the publish job of the signing workflow writes
    to it. The pages are always built from this branch, never from the
    published site.
-   **Archives:** Every release tag's archives are attached to its
    GitHub Release. GitHub Releases are the durable store. The pages
    carry a copy of every archive the index lists, because the updater
    follows redirects only within one origin.
-   **Retention:** For each package, the index lists the newest version
    that is not a pre-release in every major.minor line. It also lists
    every version among the newest 10, pre-releases included.
    Pre-releases appear only through this second rule. Pruned versions
    stay downloadable from GitHub Releases.

The updater installs the newest candidate directly, so an installation
that lags behind needs no intermediate versions. Keeping one version
per major.minor line still serves installations held back on an older
line, for example by a compatibility requirement: they find the best
version of their line even after 10 newer releases. The newest 10 keep
recent pre-releases available for testing.

## Rationale

A static repository is inexpensive and sufficient for version discovery
and archive delivery. A defined protocol allows additional repositories
without changing the package manager.

## Consequences

### Positive Consequences

-   Simple repository hosting.
-   Multiple independent update sources.
-   Clear separation between discovery and installation.

### Negative Consequences / Trade-offs

-   Repository metadata format and precedence rules must be specified.
-   Conflicting package IDs or versions across repositories need
    deterministic handling.

### Neutral Consequences

-   The exact index schema and caching rules remain to be specified.
-   Publishers generate the index from their own authoritative copy,
    never from the content of the host (ADR 016).

## Implementation Notes

Define a repository index containing repository identity and
package/version metadata, including download location, compatibility
requirements, and integrity information. Store configured sources per
installation and allow administrators to enable or disable them.

Archive locations may be relative to the index, so a repository can move
between hosts without regenerating it. Publishers may prune versions that
are no longer worth installing to keep the index small. Static hosts
cannot list directories, so the index is also the only way to discover
the packages a repository offers.

## Security Considerations

Use HTTPS, but do not treat transport security as package authenticity.
Verify package signatures independently. Validate repository URLs and
avoid server-side request forgery when fetching administrator-configured
sources. Repository requests go through the core networking module,
whose loopback and private-address guard (ADR 024) provides this
protection.

## Open Questions

-   [x] How are duplicate package IDs from multiple repositories
    prioritized? Not at all: an installed package is bound to its source
    (see Packages are bound to their source).
-   [x] Should repositories support authentication for private
    organizational packages? Not yet; repositories are public, and
    signatures protect integrity, not confidentiality. When private
    packages are needed, a source gets optional HTTP Basic credentials,
    stored as a secret in the installation configuration (ADR 019) and
    sent only to that source's host, never across redirects to other
    hosts and never logged (ADR 035).

## References

-   014_package_management_architecture.md
-   016_package_integrity_and_signature_verification.md
-   024_no_loopback_requests.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Ignore unknown fields   Project stakeholders
                          of the index; keep the
                          signature envelope
                          strict

  2026-12-21              Mark the plugin parts   Project stakeholders
                          as deferred
  2026-12-21              Host the official       Project stakeholders
                          repository on GitHub
                          Pages; keep release
                          records on an orphan
                          branch; define the
                          retention rule

  2026-12-20              Bind packages to their  Project stakeholders
                          source repository; keep
                          repositories public

  2026-12-20              List the manifest       Project stakeholders
                          format in the index

  2026-12-19              Define the repository   Project stakeholders
                          as static files with
                          one signed index

  2026-12-07              Use the networking      Project stakeholders
                          guard from ADR 024 for
                          SSRF protection
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
