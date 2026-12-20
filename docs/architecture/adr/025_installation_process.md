# ADR 025: Installation Process

-   **Number:** 025
-   **Status:** Proposed
-   **Date:** 2026-12-19
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [015_update_repository_architecture.md](./015_update_repository_architecture.md);
    [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md)

## Context

Administrators install the CMS on ordinary PHP shared hosting without
shell access (ADR 005). A release contains thousands of files, for
example Composer dependencies and the built React application.
Uploading these one by one over FTP is slow and often fails halfway.

Hosts differ in where files may go. Some let administrators point the
document root at any directory, some fix the document root, and some
forbid writing outside it through `open_basedir`. Application code and
installation data should stay outside the document root where the host
allows it (ADR 005, ADR 019).

Packages are verified by signature (ADR 016). An installation process
that copies unverified files onto the server would bypass this.

## Decision Drivers

-   Work on shared hosting without shell access or build tools.
-   Avoid uploading thousands of individual files.
-   Verify the installed code with the same signatures as updates.
-   Adapt the file layout to each host's restrictions.
-   Reuse the update pipeline instead of building a second one.
-   Keep the part that rarely changes small.

## Considered Options

### Option 1: Upload the full package

Administrators download the release archive, extract it locally, upload
all files over FTP, and open a setup page.

**Advantages:**

-   One artifact for installation and updates.
-   Familiar from other PHP applications.

**Disadvantages:**

-   Uploading thousands of files is slow and error-prone.
-   Administrators must arrange code and web root by hand.
-   The uploaded files are never verified on the server.

### Option 2: Installer that downloads the package

Administrators upload a single installer file and open it in the
browser. It downloads the signed core package from the official
repository, verifies it, extracts it on the server, and places the
files.

**Advantages:**

-   One file to upload.
-   The package is verified on the server.
-   The installer can detect the host's restrictions and choose a
    layout.
-   Installation reuses the update pipeline.

**Disadvantages:**

-   Requires outgoing HTTPS from the host.
-   The installer file becomes the starting point of trust.

### Option 3: Installer with local package fallback

As Option 2, but if the package files are present next to the
installer, it uses them instead of downloading.

**Advantages:**

-   All advantages of Option 2.
-   Also works on hosts without outgoing HTTPS.

**Disadvantages:**

-   Slightly more installer logic than Option 2.

### Option 4: Shell or Composer installation

Administrators run `composer create-project` or a setup command.

**Advantages:**

-   Simple for developers.

**Disadvantages:**

-   Requires shell access, which shared hosting often lacks (ADR 005).

## Decision

Use Option 3. The following rules are mandatory:

-   **Single PHAR file:** The installer is distributed as one PHAR file
    with a `.phar.php` name, so hosts that do not execute `.phar` files
    still run it.
-   **Built from the update pipeline:** The installer is built from the
    same repository code that the updater uses to download, verify, and
    extract packages. It has no separate implementation of these steps.
-   **Verification:** The installer contains the official repository
    location and its public root key. It verifies every package as
    defined in ADR 016 before extracting anything.
-   **Local fallback:** If a core package archive and the signed
    repository index that lists it are present next to the installer,
    the installer uses them instead of downloading and verifies them in
    the same way.
-   **Placement by role:** The installer places code and web root files
    according to the host's restrictions, using the layouts in the
    implementation notes, and records the chosen locations in
    installation configuration.
-   **Bootstrap only:** The installer ends once the files are in place.
    Database connection, first administrator, and storage provisioning
    (ADR 019) happen in a setup flow that ships inside the installed
    application.
-   **No leftovers:** After a successful installation, the installer
    deletes itself, or refuses to run again if it cannot.

Out of scope for this ADR:

-   The archive format and directory names, defined in ADR 014.
-   The setup flow inside the application.

## Rationale

Option 1 fails on the main problems of shared hosting: large FTP
uploads, manual placement, and no verification. Option 4 needs shell
access. Options 2 and 3 upload one file, verify the package on the
server, and adapt to the host.

Option 3 adds the local fallback so that installation also works on
hosts that block outgoing connections. The cost is small, because the
fallback only replaces the download step.

Comparable PHP applications ship this kind of installer for shared
hosting, for example the Contao Manager and the Shopware installer as
`.phar.php` files.

Building the installer from the update pipeline keeps download,
verification, and extraction in one place. The hard problems of
shared hosting, such as time limits, memory limits, and restricted
paths, affect the updater in the same way (ADR 017), so the installer
adds little beyond what updates require anyway. Moving setup into the
application keeps the installer small and stable, while setup evolves
with each release.

## Consequences

### Positive Consequences

-   Administrators upload one file, or a few files on hosts without
    outgoing HTTPS.
-   Installed code is verified with the same signatures as updates.
-   One implementation of download, verification, and extraction.
-   The setup flow can change with each release without a new
    installer.

### Negative Consequences / Trade-offs

-   The installer needs a build step that bundles the update pipeline
    into a PHAR.
-   The installer embeds the official root key, so replacing the root
    key (ADR 016) also requires a new installer release. Rotating the
    signing key does not.
-   Work must be split across several requests to stay within time
    and memory limits.
-   The local fallback needs the signed index next to the archive,
    because ADR 016 signs the index rather than each archive.

### Neutral Consequences

-   A first installation behaves like an update from an empty state.
-   The installer depends on `ext-phar` and `ext-zip` on the host
    (ADR 005).

## Implementation Notes

-   **Preflight:** Check PHP version, required extensions, writable
    paths, `open_basedir`, and outgoing HTTPS before changing
    anything. Report all problems at once.
-   **Old PHP versions:** Keep the PHAR stub compatible with older PHP
    versions, so the installer can show a clear message instead of a
    parse error.
-   **Steps:** Download, verify, extract, and place in separate steps
    across requests. Store progress so an interrupted step can resume.
-   **Layouts:** Prefer the first layout the host allows:
    -   Document root points at the web root directory; code sits next
        to it.
    -   Document root is fixed; code sits in a directory outside it.
    -   Everything must stay inside the document root; code sits in a
        subdirectory that denies all HTTP access.
-   **Location configuration:** Front controllers read the code
    location from installation configuration rather than assuming a
    fixed relative path.
-   **Networking:** Downloads use the core networking module (ADR 024).

## Security Considerations

The installer is the starting point of trust. Distribute it only over
HTTPS from the official project site and publish its SHA-256 digest
there.

While the installer is on the server, anyone who finds its URL could
run it. It must refuse to run against an existing installation and
must not reveal configuration or credentials.

Validate archive entries before extraction: reject absolute paths,
traversal sequences, and links, and enforce size limits. Code placed
inside the document root must be blocked from HTTP access, and the
installer must confirm this block before completing. It cannot request
its own host to test the block (ADR 024); the administrator's browser
can, for example by requesting a probe file and reporting the result.

## Open Questions

-   [ ] How is an installation in progress protected from a second
    visitor who finds the installer URL?
-   [ ] Should there be a single offline installer that embeds the
    package and its signed index, instead of separate files next to
    the installer?
-   [ ] Is a browser-side probe reliable enough to confirm that a deny
    rule in the document root is effective?

## References

-   005_shared_hosting_deployment_architecture.md
-   014_package_management_architecture.md
-   016_package_integrity_and_signature_verification.md
-   017_application_update_and_rollback_strategy.md
-   019_persistent_installation_storage.md
-   024_no_loopback_requests.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Embed the root key      Project stakeholders
                          instead of the signing
                          key

  2026-12-19              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
