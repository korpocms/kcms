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

**Advantages:**

-   Mature ecosystem.
-   Typed application code.
-   Static production output.
-   Vite provides a straightforward build workflow.

**Disadvantages:**

-   Requires a defined runtime contract for dynamically loaded plugin
    bundles.

### Option 2: Server-rendered PHP templates

Render pages on the server with limited client-side JavaScript.

**Advantages:**

-   Simple hosting and no SPA runtime.

**Disadvantages:**

-   Less suitable for the desired rich application UI and
    plugin-contributed interactive pages.

### Option 3: Other SPA framework

Use another component-based frontend framework.

**Advantages:**

-   Could provide similar capabilities.

**Disadvantages:**

-   No specific advantage identified in this project's requirements.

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
