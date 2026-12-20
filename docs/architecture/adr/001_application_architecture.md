# ADR 001: Application Architecture

-   **Number:** 001
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [006_database_abstraction_and_orm.md](./006_database_abstraction_and_orm.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [026_source_layout.md](./026_source_layout.md)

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

The PHP backend and React frontend have separate module graphs. Each graph
contains technical `core` modules, feature modules, and an `app` module that
coordinates them. The `app` module may know the public business contracts of
all features and core modules. It adapts feature contracts when coordinating
a cross-feature workflow. Feature modules do not depend on one another. Core
modules contain reusable technical capabilities, not business abstractions,
and do not depend on feature modules.

Plugins are not part of either module graph. They are discovered at runtime
from the installation's plugin directory and integrate only through the
extension API defined in ADRs 009, 011, and 012. First-party source never
references plugin code statically.

Each feature module has exactly three layers:

-   **L2 Presentation:** UI, HTML rendering, or exposed API adapters.
-   **L1 Domain:** the feature's business capabilities and rules.
-   **L0 Data Access:** persistence and technical services used by the
    feature, such as logging and networking.

Every source unit in a feature or core module belongs to exactly one layer.
Core modules are assigned to a layer according to their technical role.
Each feature root contains only the three layer directories. Their names do
not include the L0/L1/L2 identifiers. PHP uses `Presentation`, `Domain`, and
`DataAccess` directories to match its namespace/path convention; the
TypeScript graph uses kebab-case. ADR 026 defines the source layout.

Runtime calls flow down from L2 to L1 to L0. L2 does not access L0 directly,
and L1 does not depend on L2. Source imports follow the same direction, with
one explicit exception: an L0 adapter may import an L1-owned port and the
types required to implement that port. It must not import L1 implementation
details. The app composition root is outside this feature-layer dependency
ordering.

Each feature exposes one facade as its public business behavior seam and an
external model as its public business data contract. The internal domain
model and other implementation details remain private to the feature. The
`app` module may additionally use explicitly designated L2 presentation
entrypoints to mount UI and register HTML/API delivery handlers; feature
modules cannot use another feature's presentation entrypoints. Model state is
read-only and follows data-class-style contracts. HTTP API and UI presentation
models are separate types. The internal domain model has a clearly defined
mutation API for use within its feature. Detailed mutation semantics are
deferred.

Each feature facade receives only the core abstractions it needs and the
registered implementations of its own extension ports. An extension port is
an interface in the feature's domain layer that code outside the feature
implements, such as a plugin block type. The app collects these
implementations and passes them to the facade; it never implements a port
inside the feature or constructs feature internals. The facade assembles the
feature's internal dependency graph through a module-private DI mechanism.
ADR 026 places it in a dedicated assembly unit and wires it by hand,
without a DI library.

PHP has separate L2 presentation paths for rendered HTML and the JSON API
inside feature modules. Shared app routing and the root/API front controllers
select and dispatch to those paths. Both paths use the same feature facades
and underlying business logic.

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

Pass core abstractions and extension-port implementations to feature facades
through constructor injection; each facade assembles its own internals
through a module-private DI mechanism.
Keep the mechanism hidden from callers and feature-to-feature dependencies.
ADR 026 defines the wiring: manual, without a DI library. Keep HTTP
controllers and other presentation adapters thin, and route business
behavior through feature facades. Enforce layer and module dependencies with
architecture checks, including dependency-cycle checks, once the project
structure is implemented. Plugins integrate through the versioned extension
API and never reference feature facades or extension ports directly; plugins
implement versioned contracts, which the app adapts to feature ports
(ADR 011). Keep graceful
degradation as a cross-cutting request-handling rule: isolate recoverable
errors, use a safe fallback, and continue the request when possible.
Server-side code never sends HTTP requests to its own instance; use facades
instead (ADR 024).

## Security Considerations

Enforce authorization in the backend regardless of frontend visibility.
Treat plugin code as trusted executable code and apply secure defaults
to module interfaces.

## Open Questions

-   [x] Which domain modules belong in the initial core release? The
    first development release contains only the `Access` feature
    (ADR 027), on top of the core modules. `Files`, `Pages`, `Members`,
    events, event photos, and room reservations follow in later
    development releases; features do not depend on each other, so each
    can be added on its own. Until `Pages` exists, `/` shows a simple
    placeholder page with a link to the login at `/app/`, and other
    public paths answer `404`.
-   [x] Which directory casing convention should the TypeScript graph use?
    Kebab-case (ADR 026).
-   [x] How will module-private DI assembly interact with layer and cycle
    checks? Through a dedicated assembly unit in the allow-list (ADR 026).

## References

-   [architecture-enforcement.md](../architecture-enforcement.md)
-   004_api_and_backend_for_frontend.md
-   009_plugin_architecture.md
-   011_plugin_backend_extension_api.md
-   005_shared_hosting_deployment_architecture.md
-   021_public_page_rendering_and_seo.md
-   024_no_loopback_requests.md
-   026_source_layout.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Limit the first         Project stakeholders
                          development release to
                          Access, with a
                          placeholder homepage
  2026-12-20              Wire module-private DI  Project stakeholders
                          by hand (ADR 026)
  2026-12-20              Settle TypeScript       Project stakeholders
                          casing and DI assembly
                          placement in ADR 026
  2026-12-07              Reference the loopback  Project stakeholders
                          rule in ADR 024
  2026-12-07              Allow facades to        Project stakeholders
                          receive extension-port
                          implementations; place
                          plugins outside the
                          module graph
  2026-12-07              Make dependency-cycle  Project stakeholders
                          checks mandatory
  2026-12-07              Define feature-owned   Project stakeholders
                          module assembly and
                          app access to L2
                          presentation entrypoints
  2026-12-06              Record the agreed       Project stakeholders
                          frontend/backend module
                          boundaries, three-layer
                          feature structure, and
                          PHP presentation paths
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
