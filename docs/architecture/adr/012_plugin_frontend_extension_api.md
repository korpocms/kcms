# ADR 012: Plugin Frontend Extension API

-   **Number:** 012
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md)

## Context

Plugins must be able to add sub-pages and navigation entries to the
logged-in React application at `/app/`. This extension API covers
application UI; it does not let plugins own public pages or public page
routes. Public-page blocks are covered by ADR 023. Since production
installations may run on shared hosting without Node.js, plugin
frontend code must be built before installation.

## Decision Drivers

-   Allow independently installed frontend features.
-   Avoid rebuilding the core SPA on the production server.
-   Keep a stable integration contract between core and plugin bundles.
-   Prevent plugins from silently depending on incompatible frontend
    internals.

## Considered Options

### Option 1: Dynamically load prebuilt plugin bundles

The SPA discovers enabled plugins and loads their built frontend modules
at runtime.

**Advantages:** - N - o -\
- p - r - o - d - u - c - t - i - o - n -\
- b - u - i - l - d -\
- s - t - e - p - ; -\
- i - n - d - e - p - e - n - d - e - n - t - l - y -\
- i - n - s - t - a - l - l - a - b - l - e -\
- p - l - u - g - i - n -\
- U - I - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- m - o - d - u - l - e -\
- f - o - r - m - a - t - , -\
- s - h - a - r - e - d -\
- d - e - p - e - n - d - e - n - c - y - , -\
- a - n - d -\
- c - o - m - p - a - t - i - b - i - l - i - t - y -\
- r - u - l - e - s - .

### Option 2: Compile plugins into core SPA

Rebuild the SPA whenever a plugin is installed or updated.

**Advantages:** - S - i - m - p - l - e - r -\
- s - t - a - t - i - c -\
- m - o - d - u - l - e -\
- g - r - a - p - h -\
- a - n - d -\
- t - y - p - e -\
- c - h - e - c - k - i - n - g - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- N - o - d - e - / - b - u - i - l - d -\
- t - o - o - l - i - n - g -\
- o - n -\
- t - h - e -\
- i - n - s - t - a - l - l - a - t - i - o - n -\
- o - r -\
- a -\
- c - e - n - t - r - a - l - i - z - e - d -\
- p - e - r - - - i - n - s - t - a - l - l -\
- b - u - i - l - d -\
- p - i - p - e - l - i - n - e - .

### Option 3: Use iframe-based plugin pages

Render plugin interfaces in isolated frames.

**Advantages:** - S - t - r - o - n - g - e - r -\
- U - I -\
- i - s - o - l - a - t - i - o - n -\
- i - n -\
- s - o - m - e -\
- c - a - s - e - s - .

**Disadvantages:** - P - o - o - r -\
- i - n - t - e - g - r - a - t - i - o - n -\
- a - n - d -\
- m - o - r - e -\
- c - o - m - p - l - i - c - a - t - e - d -\
- a - u - t - h - e - n - t - i - c - a - t - i - o - n -\
- a - n - d -\
- n - a - v - i - g - a - t - i - o - n - .

## Decision

Use prebuilt frontend bundles that the core React application at `/app/`
can discover and load dynamically. The production installation must
not need Node.js to install or activate a plugin. These bundles
contribute application UI only; plugin public-page blocks use the
separate contract in ADR 023. The precise module format and shared React
dependency strategy will be specified before the plugin API is
finalized.

## Rationale

Runtime loading meets the shared-hosting constraint while allowing
plugins to contribute pages and navigation independently of core
releases.

## Consequences

### Positive Consequences

-   Plugins can add UI without rebuilding the core SPA.
-   Frontend assets can be shipped in plugin archives.
-   Plugin UI remains integrated with the CMS navigation.

### Negative Consequences / Trade-offs

-   Runtime compatibility and shared dependency management are
    non-trivial.
-   A faulty plugin bundle can affect the SPA runtime.

### Neutral Consequences

-   Plugins should use documented public UI APIs rather than importing
    private core modules.

## Implementation Notes

The backend should expose metadata for enabled plugins, including
frontend entry points and compatibility information. The `/app/`
application should register plugin routes and navigation through a
constrained contract. These are authenticated application routes, not
public page URLs.
Version the frontend extension API independently or as part of the core
compatibility policy.

## Security Considerations

Only load bundles from installed and trusted plugin packages. Enforce
backend authorization independently of frontend route visibility.
Consider CSP and avoid granting plugins unnecessary access to browser
storage or global application state.

## Open Questions

-   [ ] Use native ES modules, import maps, or another module federation
    approach?
-   [ ] How will React and shared UI dependencies be versioned and
    deduplicated?
-   [ ] What happens when a plugin bundle fails to load?

## References

-   002_frontend_technology_stack.md
-   009_plugin_architecture.md
-   010_plugin_package_structure.md
-   023_block_type_and_plugin_extension_contract.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
