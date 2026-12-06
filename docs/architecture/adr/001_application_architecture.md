# ADR 001: Application Architecture

-   **Number:** 001
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:** None

## Context

The product is a specialized CMS for a bounded set of capabilities such
as member lists, address management, file storage, public pages, event
photos, and room reservations. It is expected to remain a
small-to-medium application rather than grow into a large distributed
system. It must be installable on ordinary PHP shared hosting and
support a modern React user interface.

## Decision Drivers

-   Keep deployment and operations simple and affordable.
-   Maintain a clear frontend/backend boundary.
-   Support plugins without prematurely adopting microservices.
-   Allow the application to evolve without coupling every feature to
    the core.

## Considered Options

### Option 1: Modular monolithic application

A single deployable application with explicit internal modules and
extension points.

**Advantages:** - S - i - m - p - l - e -\
- d - e - p - l - o - y - m - e - n - t -\
- a - n - d -\
- l - o - c - a - l -\
- d - e - v - e - l - o - p - m - e - n - t - ; -\
- s - t - r - a - i - g - h - t - f - o - r - w - a - r - d -\
- t - r - a - n - s - a - c - t - i - o - n - s -\
- a - n - d -\
- s - h - a - r - e - d -\
- d - o - m - a - i - n -\
- c - o - n - c - e - p - t - s - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- d - i - s - c - i - p - l - i - n - e -\
- t - o -\
- p - r - e - s - e - r - v - e -\
- m - o - d - u - l - e -\
- b - o - u - n - d - a - r - i - e - s - ; -\
- a -\
- f - a - i - l - u - r - e -\
- i - n -\
- t - h - e -\
- a - p - p - l - i - c - a - t - i - o - n -\
- c - a - n -\
- a - f - f - e - c - t -\
- t - h - e -\
- w - h - o - l - e -\
- i - n - s - t - a - l - l - a - t - i - o - n - .

### Option 2: Microservices

Split capabilities into independently deployed services.

**Advantages:** - I - n - d - e - p - e - n - d - e - n - t -\
- s - c - a - l - i - n - g -\
- a - n - d -\
- d - e - p - l - o - y - m - e - n - t - ; -\
- s - t - r - o - n - g -\
- s - e - r - v - i - c - e -\
- b - o - u - n - d - a - r - i - e - s - .

**Disadvantages:** - O - p - e - r - a - t - i - o - n - a - l - l - y
-\
- e - x - p - e - n - s - i - v - e -\
- a - n - d -\
- d - i - s - p - r - o - p - o - r - t - i - o - n - a - t - e -\
- t - o -\
- t - h - e -\
- e - x - p - e - c - t - e - d -\
- s - c - a - l - e - ; -\
- d - i - f - f - i - c - u - l - t -\
- f - i - t -\
- f - o - r -\
- s - h - a - r - e - d -\
- h - o - s - t - i - n - g - .

### Option 3: Unstructured PHP application

Implement features as standalone scripts and pages.

**Advantages:** - L - o - w -\
- i - n - i - t - i - a - l -\
- s - e - t - u - p -\
- c - o - s - t - .

**Disadvantages:** - P - o - o - r -\
- l - o - n - g - - - t - e - r - m -\
- m - a - i - n - t - a - i - n - a - b - i - l - i - t - y - , -\
- w - e - a - k -\
- b - o - u - n - d - a - r - i - e - s - , -\
- a - n - d -\
- d - i - f - f - i - c - u - l - t -\
- p - l - u - g - i - n -\
- i - n - t - e - g - r - a - t - i - o - n - .

## Decision

Adopt a modular monolithic CMS. The installation consists of a React
SPA, a PHP application/API, a relational database, and persistent
filesystem storage. Core capabilities and plugins are organized into
modules with explicit contracts. Microservices are out of scope unless a
concrete future requirement justifies extracting a component.

The React application serves logged-in users. Public authored pages are
rendered by PHP as defined in ADR 021. Across the application, recoverable
failures should be handled at the narrowest safe boundary so an isolated
failure does not fail an otherwise recoverable request. Failures should
be logged and surfaced to administrators without exposing internal
details to visitors.

## Rationale

A modular monolith provides the required separation of concerns while
keeping installation, updates, backups, and hosting straightforward. The
expected product scope does not justify the operational overhead of
distributed services.

## Consequences

### Positive Consequences

-   One installation and deployment unit.
-   Clear internal boundaries without distributed-system complexity.
-   Suitable for conventional PHP hosting.

### Negative Consequences / Trade-offs

-   Modules share a runtime and may share infrastructure.
-   Boundaries must be enforced through code review and architecture
    tests.

### Neutral Consequences

-   A module may later be extracted if independent scaling or deployment
    becomes necessary.

## Implementation Notes

Organize code into core/domain, application, and infrastructure
concerns. Keep HTTP controllers thin and route application behavior
through services. Plugins integrate through documented extension APIs
rather than modifying core internals. Keep graceful degradation as a
cross-cutting request-handling rule: isolate recoverable errors, use a
safe fallback, and continue the request when possible.

## Security Considerations

Enforce authorization in the backend regardless of frontend visibility.
Treat plugin code as trusted executable code and apply secure defaults
to module interfaces.

## Open Questions

-   [ ] Which domain modules belong in the initial core release?

## References

-   004_api_and_backend_for_frontend.md
-   009_plugin_architecture.md
-   005_shared_hosting_deployment_architecture.md
-   021_public_page_rendering_and_seo.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
