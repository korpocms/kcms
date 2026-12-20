# ADR 004: API and Backend for Frontend

-   **Number:** 004
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [003_backend_technology_stack.md](./003_backend_technology_stack.md);
    [029_spec_first_api.md](./029_spec_first_api.md)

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

**Advantages:**

-   Clear trust boundary.
-   Tailored responses.
-   Centralized business workflows.

**Disadvantages:**

-   Requires API contracts and versioning discipline.

### Option 2: Direct browser-to-database access

Allow the frontend to communicate directly with the database or database
gateway.

**Advantages:**

-   Potentially fewer backend endpoints.

**Disadvantages:**

-   Exposes sensitive infrastructure and makes authorization/business
    logic difficult to secure.

### Option 3: Generic CRUD-only API

Expose database tables through generic endpoints.

**Advantages:**

-   Fast to scaffold.

**Disadvantages:**

-   Leaks persistence structure and cannot adequately represent domain
    workflows or permissions.

## Decision

The PHP application will act as the backend for frontend (BFF) and
application API. The SPA communicates with it over HTTPS using JSON
requests and responses. All database access, authorization decisions,
validation, and privileged operations remain server-side.

The API is defined spec-first: an OpenAPI document is the contract, and
code in both runtimes is generated from it and tested against it
(ADR 029).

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

-   The API uses RPC-style operations over `POST` with versions per
    operation (ADR 032).

## Implementation Notes

Use a consistent JSON response and error format. Define
authentication/session behavior, pagination, filtering, validation
errors, and API compatibility conventions. Keep API presentation adapters
thin, map feature external models to API models, and delegate behavior
through feature facades as defined in ADR 001.

## Security Considerations

Authorize every request on the server. Do not rely on hidden UI elements
as access control. Apply CSRF protections for cookie-based sessions,
rate-limit sensitive actions where possible, and audit important
administrative operations.

## Open Questions

-   [x] Should the API be versioned from its first release? Yes, per
    operation, starting at `v1` (ADR 032).
-   [x] Which authentication/session strategy best fits shared hosting?
    Database sessions with an HttpOnly cookie (ADR 030).

## References

-   003_backend_technology_stack.md
-   011_plugin_backend_extension_api.md
-   021_public_page_rendering_and_seo.md
-   022_page_content_and_revision_lifecycle.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Adopt the RPC           Project stakeholders
                          conventions of ADR 032
  2026-12-20              Settle sessions in      Project stakeholders
                          ADR 030
  2026-12-20              Define the API spec-    Project stakeholders
                          first (ADR 029)
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
