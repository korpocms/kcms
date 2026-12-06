# ADR 002: Frontend Technology Stack

-   **Number:** 002
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md)

## Context

The CMS requires a modern, interactive application for logged-in users
and SEO-sensitive public-facing pages. Plugin packages must contribute
frontend functionality without requiring a JavaScript build tool on the
production shared-hosting server. Public page rendering is addressed
separately in ADR 021.

## Decision Drivers

-   Use a maintainable component-based UI framework.
-   Support TypeScript and a repeatable production build.
-   Allow plugins to contribute frontend functionality after
    installation.
-   Keep Node.js out of the production runtime.

## Considered Options

### Option 1: React, TypeScript, and Vite

Build the SPA and plugin bundles during development or release
packaging.

**Advantages:** - M - a - t - u - r - e -\
- e - c - o - s - y - s - t - e - m - ; -\
- t - y - p - e - d -\
- a - p - p - l - i - c - a - t - i - o - n -\
- c - o - d - e - ; -\
- s - t - a - t - i - c -\
- p - r - o - d - u - c - t - i - o - n -\
- o - u - t - p - u - t - ; -\
- V - i - t - e -\
- p - r - o - v - i - d - e - s -\
- a -\
- s - t - r - a - i - g - h - t - f - o - r - w - a - r - d -\
- b - u - i - l - d -\
- w - o - r - k - f - l - o - w - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- a -\
- d - e - f - i - n - e - d -\
- r - u - n - t - i - m - e -\
- c - o - n - t - r - a - c - t -\
- f - o - r -\
- d - y - n - a - m - i - c - a - l - l - y -\
- l - o - a - d - e - d -\
- p - l - u - g - i - n -\
- b - u - n - d - l - e - s - .

### Option 2: Server-rendered PHP templates

Render pages on the server with limited client-side JavaScript.

**Advantages:** - S - i - m - p - l - e -\
- h - o - s - t - i - n - g -\
- a - n - d -\
- n - o -\
- S - P - A -\
- r - u - n - t - i - m - e - .

**Disadvantages:** - L - e - s - s -\
- s - u - i - t - a - b - l - e -\
- f - o - r -\
- t - h - e -\
- d - e - s - i - r - e - d -\
- r - i - c - h -\
- a - p - p - l - i - c - a - t - i - o - n -\
- U - I -\
- a - n - d -\
- p - l - u - g - i - n - - - c - o - n - t - r - i - b - u - t - e - d
-\
- i - n - t - e - r - a - c - t - i - v - e -\
- p - a - g - e - s - .

### Option 3: Other SPA framework

Use another component-based frontend framework.

**Advantages:** - C - o - u - l - d -\
- p - r - o - v - i - d - e -\
- s - i - m - i - l - a - r -\
- c - a - p - a - b - i - l - i - t - i - e - s - .

**Disadvantages:** - N - o -\
- s - p - e - c - i - f - i - c -\
- a - d - v - a - n - t - a - g - e -\
- i - d - e - n - t - i - f - i - e - d -\
- i - n -\
- t - h - i - s -\
- p - r - o - j - e - c - t - ' - s -\
- r - e - q - u - i - r - e - m - e - n - t - s - .

## Decision

Use React with TypeScript for the logged-in application at `/app/` and
Vite as the frontend build tool. Build artifacts are generated before
deployment and served as static files. Production installations must
not require Node.js or npm to be installed. Public authored pages are
rendered by PHP according to ADR 021; they do not depend on the React
application to create their initial page content.

## Rationale

This matches the desired modern UI and permits static hosting of the
core application frontend. Separate contracts allow installed plugins
to provide prebuilt application bundles and public-page block types.

## Consequences

### Positive Consequences

-   Modern, typed frontend development.
-   Static assets can be served directly by Apache or another web
    server.
-   No persistent Node.js process is needed.

### Negative Consequences / Trade-offs

-   Frontend build tooling is required in the development/release
    pipeline.
-   Dynamic plugin loading requires a stable compatibility contract.

### Neutral Consequences

-   The exact component library, state-management approach, and routing
    library remain implementation choices.

## Implementation Notes

Use Vite to produce versioned static assets. Configure the web server to
return the SPA entry point for `/app/` routes, route `/api/` requests to
PHP, and send other requests through the public page resolver. Plugin
application code must be distributed as built assets. Public page blocks
follow the separate contract in ADR 023.

## Security Considerations

Only load plugin bundles from the installation's trusted plugin
directory or explicitly trusted origins. Apply a restrictive Content
Security Policy where practical and avoid unsafe dynamic code
evaluation.

## Open Questions

-   [ ] Which React router and UI component library should be selected?
-   [ ] What exact plugin module format and React compatibility policy
    should be adopted?

## References

-   012_plugin_frontend_extension_api.md
-   005_shared_hosting_deployment_architecture.md
-   021_public_page_rendering_and_seo.md
-   023_block_type_and_plugin_extension_contract.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
