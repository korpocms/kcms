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

**Advantages:**

-   No production build step.
-   Independently installable plugin UI.

**Disadvantages:**

-   Requires module format, shared dependency, and compatibility rules.

### Option 2: Compile plugins into core SPA

Rebuild the SPA whenever a plugin is installed or updated.

**Advantages:**

-   Simpler static module graph and type checking.

**Disadvantages:**

-   Requires Node/build tooling on the installation or a centralized
    per-install build pipeline.

### Option 3: Use iframe-based plugin pages

Render plugin interfaces in isolated frames.

**Advantages:**

-   Stronger UI isolation in some cases.

**Disadvantages:**

-   Poor integration and more complicated authentication and navigation.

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
