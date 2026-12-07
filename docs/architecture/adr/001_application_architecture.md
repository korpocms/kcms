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

**Advantages:**

-   Simple deployment and local development.
-   Straightforward transactions and shared domain concepts.

**Disadvantages:**

-   Requires discipline to preserve module boundaries.
-   A failure in the application can affect the whole installation.

### Option 2: Microservices

Split capabilities into independently deployed services.

**Advantages:**

-   Independent scaling and deployment.
-   Strong service boundaries.

**Disadvantages:**

-   Operationally expensive and disproportionate to the expected scale.
-   Difficult fit for shared hosting.

### Option 3: Unstructured PHP application

Implement features as standalone scripts and pages.

**Advantages:**

-   Low initial setup cost.

**Disadvantages:**

-   Poor long-term maintainability, weak boundaries, and difficult
    plugin integration.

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
