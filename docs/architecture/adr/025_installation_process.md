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
installation data must never be reachable over HTTP (ADR 005,
ADR 019).

Packages are verified by signature (ADR 016). An installation process
that copies unverified files onto the server would bypass this.

## Decision Drivers

-   Work on shared hosting without shell access or build tools.
-   Avoid uploading thousands of individual files.
-   Verify the installed code with the same signatures as updates.
-   Use one file layout that every host allows.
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
-   Every installation has the same file layout.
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

Use Option 2. The following rules are mandatory:

-   **Single PHAR file:** The installer is distributed as one PHAR file
    with a `.phar.php` name, so hosts that do not execute `.phar` files
    still run it.
-   **Built from the update pipeline:** The installer is built from the
    same repository code that the updater uses to download, verify, and
    extract packages. It has no separate implementation of these steps.
-   **Verification:** The installer contains the official repository
    location and its public root key. It verifies every package as
    defined in ADR 016 before extracting anything.
-   **Outgoing HTTPS required:** The installer always downloads the
    package and refuses hosts without outgoing HTTPS (ADR 005). There
    is no local fallback and no offline installer. The only exception
    is the interim install zip for the alpha (see Interim install zip).
-   **One layout:** Everything lies inside the document root. The front
    controllers, `.htaccess`, and the React app sit at its top; code
    releases and the data directory sit in a `kcms/` directory that
    denies all HTTP access (see the implementation notes). The
    installer records the code location in the paths file (ADR 019).
-   **Setup code:** Nothing is downloaded or written until the visitor
    proves access to the server's files. See Setup code.
-   **Bootstrap only:** The installer ends once the files are in place.
    Database connection, first administrator, and storage provisioning
    (ADR 019) happen in a setup flow that ships inside the installed
    application.
-   **No leftovers:** After a successful installation, the installer
    deletes itself, or refuses to run again if it cannot.

### Setup code

Bots scan for freshly uploaded installers. Whoever completes the setup
first chooses the database and becomes the first administrator, who can
install plugins and so run PHP code on the hosting account. The window
lasts from the upload until the first administrator exists, and covers
the installer and the setup flow.

1.  On its first run, the installer generates a random setup code and
    writes it to `kcms-setup-code.php` next to itself. Requested over
    HTTP, this PHP file outputs nothing (as configuration, ADR 019).
2.  The installer asks the administrator to open that file through FTP
    and enter the code. Wrong attempts are rate-limited.
3.  A correct code sets a claim cookie. Every later step, including the
    whole setup flow, requires it; other visitors only see that an
    installation is in progress.
4.  Once the first administrator exists, the code file and the claim are
    deleted, and the normal login applies.
5.  To reset a lost claim, the administrator deletes
    `kcms-setup-code.php` through FTP. The next visit generates a new
    code and invalidates the old claim.

A claim by the first visitor was rejected because a bot can be faster
than the administrator. A password set in a file before uploading was
rejected because it is fiddly and often left at a default.

### Interim install zip

Decided on 2026-12-21, valid only during the alpha and only until the
PHAR installer exists. Until then, a first installation starts from an
install zip that the official signing workflow builds for every release
tag (ADR 016). It is not a second installer and has no logic of its
own.

-   **Distribution:** `kcms-install-<version>.zip` is attached to the
    release's GitHub Release, together with a `SHA256SUMS` file. It is
    not part of the official repository on GitHub Pages (ADR 015).
-   **Content:** the release's `public/` directory without
    `kcms-paths.php` lies at the top of the zip. `kcms-paths.php` points
    at `kcms/releases/<version>` and `kcms/data`. `kcms/releases/<version>/`
    holds the content of the core package. `kcms/data/config/repositories.php`
    configures the official repository as the only source, with its root
    key. `kcms/.htaccess` denies all HTTP access, and every directory
    below `kcms/` carries an empty `index.php`.
-   **Use:** the administrator compares the zip with `SHA256SUMS`,
    extracts it, uploads its content into the document root, and opens
    `/app/`. The application writes the setup code file and runs the
    setup flow, as after the PHAR installer.
-   **Reproducible:** the zip is built like the core package, with fixed
    times and sorted entries, so the same tag gives the same bytes.

The zip lacks what the PHAR installer adds:

-   No verification on the server. The administrator checks the digest
    by hand, and only HTTPS protects the download of `SHA256SUMS`.
-   No preflight. The administrator checks the PHP version and the
    required extensions (ADR 005) by hand.
-   No probes. The administrator checks by hand that the HTTP block of
    `kcms/` works. For example, requesting
    `kcms/releases/<version>/kcms-package.json` in the browser must not
    show its content.
-   Many files to upload instead of one.

These gaps are acceptable for test installations run by people who
know the project. Updates already go through the official repository
and its signatures, so an alpha installation still needs outgoing
HTTPS. The zip is removed once the PHAR installer exists.

Out of scope for this ADR:

-   The archive format and directory names, defined in ADR 014.
-   The setup flow inside the application.

## Rationale

Option 1 fails on the main problems of shared hosting: large FTP
uploads, manual placement, and no verification. Option 4 needs shell
access. Options 2 and 3 upload one file and verify the package on the
server.

Option 3 was rejected. An installation without outgoing HTTPS can
never update, install plugins, or learn about revoked keys (ADRs 015 to
018), so it would stay on its first version without security fixes.
Installing on such a host would create an installation that cannot be
maintained. An offline installer that embeds the package was rejected
for the same reason.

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

-   Administrators upload one file.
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
-   Hosts that block outgoing HTTPS cannot run KCMS.

### Neutral Consequences

-   A first installation behaves like an update from an empty state.
-   The installer depends on `ext-phar` and `ext-zip` on the host
    (ADR 005).

## Implementation Notes

-   **Preflight:** Check PHP version, required extensions (ADR 005),
    `open_basedir`, and outgoing HTTPS before changing anything. Test
    write access by creating, writing, renaming, and deleting a test
    file in the document root and in `kcms/`. Report all problems at
    once.
-   **Old PHP versions:** Keep the PHAR stub compatible with older PHP
    versions, so the installer can show a clear message instead of a
    parse error.
-   **Steps:** Download, verify, extract, and place in separate steps
    across requests. Store progress so an interrupted step can resume.
-   **Layout:** One layout on every host, because every host allows
    it:

    ```text
    <document root>/
    ├── index.php, api/, app/, .htaccess
    ├── kcms-paths.php     points at the active release
    └── kcms/              denies all HTTP access
        ├── releases/<version>/
        └── data/          ADR 019
    ```

    `kcms/` carries a `.htaccess` with `Require all denied`, every
    directory below the document root carries an empty `index.php`,
    and the root `.htaccess` sets `Options -Indexes`, so no directory
    is listed even where a deny rule is ignored. Layouts that place
    code or data outside the document root were dropped: they differ by
    host, make installations harder to support, and are not available
    to administrators who can only upload into one directory.
-   **Location configuration:** Front controllers read the code
    location from installation configuration rather than assuming a
    fixed relative path.
-   **Networking:** Downloads use the core networking module (ADR 024).

### Setup flow

Proposed overnight, pending review. The `Installation` feature
implements the setup flow inside the application:

-   **Steps:** `v1/installation.claim` with the setup code,
    `v1/installation.database.configure`, which tests the database
    before writing `config/database.php`, `v1/installation.migrate`, which
    runs the core migrations and can be repeated, and
    `v1/installation.administrator.create`, which creates the first
    administrator through the `Access` feature and finishes the setup.
    `v1/installation.status` reports the state: `unclaimed`,
    `claimed-by-other`, or `installed` to everyone; `claimed-by-you`,
    `database-configured`, or `migrated` only to the claimant.
-   **Database test:** connecting is not enough, because shared hosts
    may hand out database users with only data rights, and the first
    migration would fail. The test therefore also tries the schema
    changes the migrations make on two probe tables, `kcms_setup_probe`
    and `kcms_setup_probe_child`: it creates them with an index and a
    foreign key, alters one, writes, reads, and deletes rows, and drops
    both again, leftovers of an aborted test first. It stops at the first
    failure. A missing right refuses the step with the business error
    `PrivilegeMissing`, which names the action the user may not take;
    any other failure refuses it with `ConnectionFailed`. Nothing is
    written in either case, and no probe table is left behind.
-   **Routing:** until the setup is finished, the API routes only the
    setup operations and the health check, and every caller is
    anonymous: no session is looked up. Once it is finished, every setup
    operation except the status answers with the business error
    `WrongState`.
-   **Code file:** `kcms-setup-code.php` lies in the document root, next
    to the front controllers and the paths file. Like a front controller,
    it first requires `backend/bootstrap.php` of the active release, so
    it passes the stream wrapper check of ARCH-12, and returns the code.
    The application reads the code from the file without including it.
    The first status request without a code file writes a new one. A code
    has three groups of four characters from an alphabet without `0`,
    `O`, `1`, `I`, and `L`; letter case, spaces, and dashes are ignored
    when it is entered.
-   **Claim:** a correct code sets the cookie `__Host-kcms-setup` with
    the settings of the session cookie (ADR 030). `config/installation.php`
    stores the SHA-256 hash of its token and a fingerprint of the code,
    so a new code file ends the claim. A new claim replaces the earlier
    one. Once the setup is finished, the claim is deleted and the cookie
    is cleared.
-   **Throttling:** wrong codes are counted for all callers together,
    because there is one code: five are free, then the delay of ADR 030
    applies. They are forgotten after 24 hours, after a correct code, and
    when a new code is written. The count lives in
    `config/installation.php`, because there may be no database yet.
-   **Development:** a development release suggests the connection from
    its configuration or the `DB_*` environment variables to the
    claimant, never the password.
-   **Screens:** proposed overnight, pending review. The app loads the
    setup state before any route. Until the setup is finished, every
    address below `/app/` shows the setup at `/app/setup`; afterwards
    `/app/setup` leads to the login. The setup shows one step at a time:
    the code, with where to find the file, the database form with the
    suggested fields and an empty password, one button that creates the
    tables, and the administrator form, which states the password rule
    of 12 to 128 characters. A browser without the claim sees only that
    the setup is in progress. A step refused for a missing claim or a
    wrong state loads the state again and shows the step it is at.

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
installer must confirm this block before completing, unless the
administrator accepts an unknown result (see Probe rules). It cannot
request its own host to test the block (ADR 024); the administrator's
browser can, for example by requesting a probe file and reporting the
result.

### Probe rules

The server places probe files with a fresh random value and name in
`kcms/`: a static text file, and a PHP file that would output its value
if it ran. The browser requests both without caching and reports the
result:

-   **Blocked:** the server answered, but no response contains the
    value. Some hosts answer a blocked file with a custom page and status
    200, so the result depends on the content, never on the status
    code.
-   **Exposed:** a response contains the value. The installer stops
    with instructions for fixing the rule.
-   **Unknown:** no answer, for example a network error, a timeout, or a
    request blocked by a browser extension or proxy. Unknown never
    counts as blocked. The probe retries a few times; if the result
    stays unknown, the installer explains the risk and lets the
    administrator continue at their own risk. The decision is recorded
    in the activity log (ADR 035).

The block can stop working later, for example when the host changes its
web server or disables `.htaccess` overrides. Configuration stays safe,
because it is PHP that outputs nothing (ADR 019), but uploads and
backups would become downloadable. The administration area therefore
repeats the browser probe about once a day while an administrator is
signed in. If the probe file becomes reachable, administrators see a
prominent warning and receive an e-mail. An unknown result is logged
and retried at the next check.

## Open Questions

-   [x] How is an installation in progress protected from a second
    visitor who finds the installer URL? Through a setup code read
    from a file through FTP, then a claim cookie until the first
    administrator exists (see Setup code).
-   [x] Should there be a single offline installer that embeds the
    package and its signed index, instead of separate files next to
    the installer? No. Outgoing HTTPS is required, and there is no
    offline installation at all (see Rationale). The interim install
    zip of the alpha is a temporary exception (see Interim install
    zip).
-   [x] Is a browser-side probe reliable enough to confirm that a deny
    rule in the document root is effective? Yes, when it judges the
    content rather than the status code and never treats a missing
    answer as blocked. If the result stays unknown, the administrator
    may continue at their own risk (see Probe rules).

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
  2026-12-21              Test the schema rights  Project stakeholders
                          of the database user in
                          the database step
                          (proposed overnight,
                          pending review)

  2026-12-21              Allow an interim        Project stakeholders
                          install zip during the
                          alpha

  2026-12-21              Describe the setup      Project stakeholders
                          screens (proposed
                          overnight, pending
                          review)

  2026-12-21              Define the setup flow   Project stakeholders
                          inside the application
                          (proposed overnight,
                          pending review)

  2026-12-20              Keep all files in the   Project stakeholders
                          document root; test
                          write access in the
                          preflight; protect
                          setup with a code;
                          require outgoing HTTPS
                          instead of a local
                          fallback; define the
                          probe rules

  2026-12-20              Embed the root key      Project stakeholders
                          instead of the signing
                          key

  2026-12-19              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
