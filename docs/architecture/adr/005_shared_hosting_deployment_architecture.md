# ADR 005: Shared Hosting Deployment Architecture

-   **Number:** 005
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [003_backend_technology_stack.md](./003_backend_technology_stack.md);
    [025_installation_process.md](./025_installation_process.md)

## Context

Installations should be deployable to low-cost PHP webhosting packages,
including providers that execute PHP through FastCGI. The production
server may not provide Node.js, shell access, or permission to run
persistent services.

## Decision Drivers

-   Support ordinary PHP shared hosting.
-   Avoid mandatory Node.js or long-running processes in production.
-   Serve SPA assets efficiently as static files.
-   Route API requests to PHP.

## Considered Options

### Option 1: Static app, PHP API, and PHP public-page rendering

Serve built application assets from the web server, forward API and
public-page requests to PHP, and render public pages through the PHP
runtime.

**Advantages:**

-   Fits shared hosting.
-   Simple runtime.
-   Static assets are efficient.

**Disadvantages:**

-   Rewrite rules and hosting-specific PHP configuration may vary.

### Option 2: Node.js application server

Run the frontend and API through a Node process.

**Advantages:**

-   Unified server runtime and flexible request handling.

**Disadvantages:**

-   Often unavailable on basic shared hosting.

### Option 3: Fully PHP-rendered application

Render the authenticated application and all public pages through PHP.

**Advantages:**

-   Fits PHP hosting naturally.

**Disadvantages:**

-   Does not match the selected React SPA approach.

## Decision

Target a deployment model in which Apache or the hosting provider's web
server serves the built React application assets under `/app/`, routes
`/api/` requests through the provider's supported PHP integration
(commonly FastCGI), and dispatches other requests to the PHP public page
resolver. Public pages are rendered into HTML by PHP as defined in ADR
021. The application must not require Node.js or a persistent custom
server process in production.

## Rationale

This deployment model directly matches the hosting constraints and
separates static asset delivery from server-side application execution.

## Consequences

### Positive Consequences

-   Works with conventional PHP hosting when required features are
    available.
-   Static assets do not consume PHP worker capacity.
-   No Node.js process manager is required.

### Negative Consequences / Trade-offs

-   Hosting providers differ in rewrite, filesystem, cron, and PHP
    configuration support.
-   Some update and backup operations may be constrained without shell
    access.

### Neutral Consequences

-   FastCGI is a web-server-to-PHP execution interface; the exact
    provider process manager is hosting-specific.

## Implementation Notes

Package the frontend build and PHP application before upload. Provide
Apache rewrite rules or equivalent configuration that reserve `/app/`
for the React application and `/api/` for the PHP API, while public
page paths reach the PHP page resolver. Static assets must continue to
be served directly where possible. Document minimum hosting
capabilities and writable directories.

Target hosts are assumed to provide the PHP extensions `zip` and
`phar` in addition to the bundled `sodium` extension. This is confirmed
for Strato and Hetzner shared hosting. Package handling (ADR 014,
ADR 016) and the installer (ADR 025) rely on these extensions.

**Required PHP extensions:**

-   `pdo` and `pdo_mysql` for the database.
-   `sodium` for signature verification (ADR 016).
-   `zip` for package archives and backups.
-   `phar` for the installer (ADR 025).
-   `openssl` and `curl` for HTTPS downloads through the networking
    module (ADR 024).
-   `mbstring` for character-correct text handling.
-   `fileinfo` for checking the type of uploaded files (ADR 019).
-   `gd` with JPEG support for resizing photos (ADR 048). Without it,
    photos can be viewed but not uploaded.

**Optional PHP extensions:**

-   `opcache`: only speeds up requests; the update's compile check does
    not use it (ADR 017).
-   `intl` and `imagick` are decided when locale formatting or further
    image processing is introduced.

**Outgoing HTTPS:** the host must allow PHP to open outgoing HTTPS
connections. Installation, updates, and plugins download their
packages (ADRs 015, 018, 025); there is no offline installation.

**File permissions:** PHP must be able to create, write, rename, and
delete files throughout the document root, because activation renames
files at its top (ADR 017). This holds when PHP runs as the hosting
account's own user, as with FastCGI. No fixed modes are required: the
installer's preflight creates, writes, renames, and deletes a test file
in the document root and in `kcms/`, and reports any step that fails.
KCMS creates directories with mode `0755`, files with `0644`, and
configuration files with `0600`.

## Security Considerations

Configuration, storage, backups, and non-public application files lie
in a directory inside the document root that denies all HTTP access;
a browser probe confirms the rule at installation and regularly
afterwards (ADR 025). Ensure uploads cannot be executed as PHP.

## Open Questions

-   [x] What minimum filesystem permissions and PHP extensions are
    required? See Implementation Notes: a list of required extensions,
    and write access tested by the preflight instead of fixed modes.
-   [x] Will the installer support hosting layouts where the document
    root cannot be configured? Yes. Every installation uses one layout
    inside the document root, behind a deny rule (ADR 025).

## References

-   002_frontend_technology_stack.md
-   003_backend_technology_stack.md
-   019_persistent_installation_storage.md
-   021_public_page_rendering_and_seo.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-24              Require gd for photos   Project stakeholders
                          (ADR 048)
  2026-12-22              Stop using opcache for  Project stakeholders
                          the compile check

  2026-12-20              Define required         Project stakeholders
                          extensions and
                          permissions; require
                          outgoing HTTPS

  2026-12-20              Use one layout inside   Project stakeholders
                          the document root

  2026-12-19              Assume zip and phar     Project stakeholders
                          extensions; link the
                          installation process

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
