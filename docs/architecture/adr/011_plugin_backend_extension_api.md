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

**Advantages:** - C - l - e - a - r -\
- c - o - n - t - r - a - c - t - s -\
- a - n - d -\
- l - i - f - e - c - y - c - l - e -\
- c - o - n - t - r - o - l - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- A - P - I -\
- d - e - s - i - g - n -\
- a - n - d -\
- c - o - m - p - a - t - i - b - i - l - i - t - y -\
- m - a - n - a - g - e - m - e - n - t - .

### Option 2: Filesystem convention scanning

Automatically include files found in plugin directories.

**Advantages:** - L - o - w -\
- b - o - i - l - e - r - p - l - a - t - e - .

**Disadvantages:** - I - m - p - l - i - c - i - t -\
- b - e - h - a - v - i - o - r -\
- a - n - d -\
- d - i - f - f - i - c - u - l - t -\
- v - a - l - i - d - a - t - i - o - n - ; -\
- c - a - n -\
- e - x - p - o - s - e -\
- u - n - i - n - t - e - n - d - e - d -\
- f - i - l - e - s - .

### Option 3: Core file modification

Plugins patch or extend core source files.

**Advantages:** - F - l - e - x - i - b - l - e -\
- f - o - r -\
- i - n - d - i - v - i - d - u - a - l -\
- i - n - s - t - a - l - l - a - t - i - o - n - s - .

**Disadvantages:** - B - r - e - a - k - s -\
- u - p - d - a - t - e - a - b - i - l - i - t - y -\
- a - n - d -\
- c - r - e - a - t - e - s -\
- m - e - r - g - e -\
- c - o - n - f - l - i - c - t - s - .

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
