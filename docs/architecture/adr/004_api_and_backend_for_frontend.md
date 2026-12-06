# ADR 004: API and Backend for Frontend

-   **Number:** 004
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [003_backend_technology_stack.md](./003_backend_technology_stack.md)

## Context

The React application at `/app/` needs a stable server-side interface
for member management, addresses, files, public-page configuration,
event photos, and reservations. Sensitive operations and business rules
must not be implemented exclusively in the browser. Public page HTML is
rendered through the PHP page renderer described in ADR 021; the BFF
serves application data and editing workflows.

## Decision Drivers

-   Keep credentials, database access, and privileged operations
    server-side.
-   Provide an API shaped for the CMS frontend.
-   Centralize authentication, authorization, validation, and workflows.
-   Allow backend implementation details to change without rewriting the
    SPA.

## Considered Options

### Option 1: PHP JSON API acting as a BFF

Expose application-specific endpoints consumed by the SPA.

**Advantages:** - C - l - e - a - r -\
- t - r - u - s - t -\
- b - o - u - n - d - a - r - y - ; -\
- t - a - i - l - o - r - e - d -\
- r - e - s - p - o - n - s - e - s - ; -\
- c - e - n - t - r - a - l - i - z - e - d -\
- b - u - s - i - n - e - s - s -\
- w - o - r - k - f - l - o - w - s - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- A - P - I -\
- c - o - n - t - r - a - c - t - s -\
- a - n - d -\
- v - e - r - s - i - o - n - i - n - g -\
- d - i - s - c - i - p - l - i - n - e - .

### Option 2: Direct browser-to-database access

Allow the frontend to communicate directly with the database or database
gateway.

**Advantages:** - P - o - t - e - n - t - i - a - l - l - y -\
- f - e - w - e - r -\
- b - a - c - k - e - n - d -\
- e - n - d - p - o - i - n - t - s - .

**Disadvantages:** - E - x - p - o - s - e - s -\
- s - e - n - s - i - t - i - v - e -\
- i - n - f - r - a - s - t - r - u - c - t - u - r - e -\
- a - n - d -\
- m - a - k - e - s -\
- a - u - t - h - o - r - i - z - a - t - i - o - n - / - b - u - s -
i - n - e - s - s -\
- l - o - g - i - c -\
- d - i - f - f - i - c - u - l - t -\
- t - o -\
- s - e - c - u - r - e - .

### Option 3: Generic CRUD-only API

Expose database tables through generic endpoints.

**Advantages:** - F - a - s - t -\
- t - o -\
- s - c - a - f - f - o - l - d - .

**Disadvantages:** - L - e - a - k - s -\
- p - e - r - s - i - s - t - e - n - c - e -\
- s - t - r - u - c - t - u - r - e -\
- a - n - d -\
- c - a - n - n - o - t -\
- a - d - e - q - u - a - t - e - l - y -\
- r - e - p - r - e - s - e - n - t -\
- d - o - m - a - i - n -\
- w - o - r - k - f - l - o - w - s -\
- o - r -\
- p - e - r - m - i - s - s - i - o - n - s - .

## Decision

The PHP application will act as the backend for frontend (BFF) and
application API. The SPA communicates with it over HTTPS using JSON
requests and responses. All database access, authorization decisions,
validation, and privileged operations remain server-side.

## Rationale

A BFF provides the required security and application boundary while
allowing the API to reflect CMS use cases rather than raw database
tables.

## Consequences

### Positive Consequences

-   No database credentials or privileged operations in the browser.
-   Centralized authorization and business rules.
-   Frontend and persistence models can evolve independently.

### Negative Consequences / Trade-offs

-   The backend must maintain API contracts and endpoint tests.
-   The BFF can become a bottleneck if business logic is not
    modularized.

### Neutral Consequences

-   The API may use resource-oriented endpoints for CRUD and explicit
    action endpoints for workflows.

## Implementation Notes

Use a consistent JSON response and error format. Define
authentication/session behavior, pagination, filtering, validation
errors, and API compatibility conventions. Keep HTTP controllers thin
and delegate to application services.

## Security Considerations

Authorize every request on the server. Do not rely on hidden UI elements
as access control. Apply CSRF protections for cookie-based sessions,
rate-limit sensitive actions where possible, and audit important
administrative operations.

## Open Questions

-   [ ] Should the API be versioned from its first release?
-   [ ] Which authentication/session strategy best fits shared hosting?

## References

-   003_backend_technology_stack.md
-   011_plugin_backend_extension_api.md
-   021_public_page_rendering_and_seo.md
-   022_page_content_and_revision_lifecycle.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
