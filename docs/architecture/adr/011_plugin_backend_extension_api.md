# ADR 011: Plugin Backend Extension API

-   **Number:** 011
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md)

## Context

Plugins need to contribute backend behavior such as API routes,
application services, event handlers, permissions, and workflows without
editing core files.

## Decision Drivers

-   Provide stable backend extension points.
-   Keep plugin code organized and discoverable.
-   Centralize routing and authorization.
-   Avoid direct coupling to internal core implementation details.

## Considered Options

### Option 1: Explicit registration API

Plugins register routes, services, listeners, permissions, and other
contributions through documented interfaces.

**Advantages:**

-   Clear contracts and lifecycle control.

**Disadvantages:**

-   Requires API design and compatibility management.

### Option 2: Filesystem convention scanning

Automatically include files found in plugin directories.

**Advantages:**

-   Low boilerplate.

**Disadvantages:**

-   Implicit behavior and difficult validation.
-   Can expose unintended files.

### Option 3: Core file modification

Plugins patch or extend core source files.

**Advantages:**

-   Flexible for individual installations.

**Disadvantages:**

-   Breaks updateability and creates merge conflicts.

## Decision

Provide an explicit, versioned backend extension API. Plugins register
supported contributions through CMS-provided interfaces rather than
modifying core files or relying on arbitrary filesystem scanning.

## Rationale

Explicit registration makes plugin behavior inspectable, testable, and
compatible with package installation and updates.

## Consequences

### Positive Consequences

-   Stable integration boundary.
-   Centralized route and permission registration.
-   Plugins can be enabled or disabled through lifecycle management.

### Negative Consequences / Trade-offs

-   Extension APIs need documentation and compatibility guarantees.
-   Registration and bootstrapping add framework code.

### Neutral Consequences

-   Exact interfaces and dependency injection conventions will be
    defined during implementation.

## Implementation Notes

Potential registries include API routes/controllers, services, event
listeners, navigation metadata, permissions, and migrations. Plugin API
routes must be namespaced under `/api/` and pass through the same
authentication, validation, and authorization pipeline as core routes.
Plugins do not register public page routes. Public-page block renderers
are registered through the separate contract in ADR 023.

## Security Considerations

Plugin registration must not bypass access controls. Treat plugin PHP as
fully privileged application code and require trusted installation
sources.

## Open Questions

-   [ ] Should plugins use a shared dependency injection container?
-   [ ] Which lifecycle hooks are necessary and which should be
    prohibited?

## References

-   009_plugin_architecture.md
-   013_plugin_lifecycle_and_dependencies.md
-   023_block_type_and_plugin_extension_contract.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
