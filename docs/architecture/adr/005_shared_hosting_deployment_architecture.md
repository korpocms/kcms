# ADR 005: Shared Hosting Deployment Architecture

-   **Number:** 005
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [003_backend_technology_stack.md](./003_backend_technology_stack.md)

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

**Advantages:** - F - i - t - s -\
- s - h - a - r - e - d -\
- h - o - s - t - i - n - g - ; -\
- s - i - m - p - l - e -\
- r - u - n - t - i - m - e - ; -\
- s - t - a - t - i - c -\
- a - s - s - e - t - s -\
- a - r - e -\
- e - f - f - i - c - i - e - n - t - .

**Disadvantages:** - R - e - w - r - i - t - e -\
- r - u - l - e - s -\
- a - n - d -\
- h - o - s - t - i - n - g - - - s - p - e - c - i - f - i - c -\
- P - H - P -\
- c - o - n - f - i - g - u - r - a - t - i - o - n -\
- m - a - y -\
- v - a - r - y - .

### Option 2: Node.js application server

Run the frontend and API through a Node process.

**Advantages:** - U - n - i - f - i - e - d -\
- s - e - r - v - e - r -\
- r - u - n - t - i - m - e -\
- a - n - d -\
- f - l - e - x - i - b - l - e -\
- r - e - q - u - e - s - t -\
- h - a - n - d - l - i - n - g - .

**Disadvantages:** - O - f - t - e - n -\
- u - n - a - v - a - i - l - a - b - l - e -\
- o - n -\
- b - a - s - i - c -\
- s - h - a - r - e - d -\
- h - o - s - t - i - n - g - .

### Option 3: Fully PHP-rendered application

Render the authenticated application and all public pages through PHP.

**Advantages:** - F - i - t - s -\
- P - H - P -\
- h - o - s - t - i - n - g -\
- n - a - t - u - r - a - l - l - y - .

**Disadvantages:** - D - o - e - s -\
- n - o - t -\
- m - a - t - c - h -\
- t - h - e -\
- s - e - l - e - c - t - e - d -\
- R - e - a - c - t -\
- S - P - A -\
- a - p - p - r - o - a - c - h - .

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

## Security Considerations

Keep configuration, storage, backups, and non-public application files
outside the document root where possible. If hosting layout prevents
this, deny direct HTTP access explicitly. Ensure uploads cannot be
executed as PHP.

## Open Questions

-   [ ] What minimum filesystem permissions and PHP extensions are
    required?
-   [ ] Will the installer support hosting layouts where the document
    root cannot be configured?

## References

-   002_frontend_technology_stack.md
-   003_backend_technology_stack.md
-   019_persistent_installation_storage.md
-   021_public_page_rendering_and_seo.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
