# ADR 002: Frontend Technology Stack

-   **Number:** 002
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [026_source_layout.md](./026_source_layout.md);
    [034_design_system.md](./034_design_system.md)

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

### Libraries

-   **Routing: TanStack Router.** Routes are defined in code with
    `createRoute` in `app/presentation`, not with file-based routing,
    which would impose its own folder structure on the layout of
    ADR 026. Routes, path parameters, and search parameters are typed;
    a link to an unknown route is a type error.
-   **Plugin routes:** `app/composition` loads plugin metadata, calls the
    plugin registration functions (ADR 012), and creates the router only
    afterwards, so all routes exist when the router is created. The
    registrar of the host API stays independent of the router library:
    plugins register a path and a component, and `app/plugins` turns
    them into routes.
-   **Data loading: TanStack Query, used only in view models.** View
    models use it through the core module `query`, which wraps facade
    calls in reads and changes with typed states (ADR 037), and map these
    to the view state. Views never see TanStack Query. Route
    loaders of the router are not used, because they would move data
    loading out of the view models into route definitions. Only what
    decides whether a route opens at all, such as the session, is read
    in its `beforeLoad`.
-   **Client state: no library.** Screen state lives in view models
    (`useState`, `useReducer`). App-wide state, such as the signed-in
    user and their permissions, comes through a React context provided
    by `app/composition`. Server data is held by the query cache. A store
    library is reconsidered only if several screens share complex client
    state.

-   **Accessible UI building blocks: React Aria Components.** The design system
    builds its components on them; ADR 034 describes the design system.

-   **Forms: no library.** The view model owns the field values and
    errors, for example in `useReducer`, checks simple rules such as
    required fields before sending, and maps the API's errors to fields:
    the JSON pointers of a `400` and the business codes of a `422`
    (ADR 032). The view passes values, change handlers, and error
    messages to the fields of the design system; React Aria's `Form` shows the
    errors accessibly. The server's validation stays authoritative
    (ADR 029). Repeated mapping code moves into a shared helper; a
    library is reconsidered only for complex forms, such as multi-step
    forms with dependent fields. Libraries that keep form state in the
    view, such as React Hook Form or TanStack Form's field components,
    would break the rule that views only render a state.

-   **Charts: uPlot, only inside the design system.** Time series,
    such as those of the Health page (ADR 045), are drawn on a canvas
    by uPlot, wrapped in design system components. A spike with the
    Health page's charts compared it with Apache ECharts:
    -   uPlot added 23 KB gzipped, ECharts 187 KB with only the parts
        used.
    -   Three charts over 90 days of hourly points, with 21,600 heatmap
        cells, drew in about 10 ms with uPlot and about 105 ms with
        ECharts.
    -   uPlot's shared crosshair spans every chart, the heatmap
        included; ECharts' heatmap sits on a category axis and does
        not share it.
    -   uPlot has no stacked areas and no heatmap built in; the design
        system draws them with its hooks, following uPlot's examples.
    -   Canvas charts are invisible to screen readers, so each chart
        component also offers its values as a table.

-   **QR codes: uqr, only inside the design system.** The QR code that
    sets up contacts sync holds a password (ADR 046), so the browser
    computes it itself. uqr is maintained, MIT-licensed, has no
    dependencies, and returns the plain grid of modules, which a design
    system component draws as SVG.

-   **UI libraries: only inside the design system.** Code outside
    `frontend/src/design-system/` imports only `react`, `react-dom`,
    `@tanstack/react-query`, `@tanstack/react-router`, and
    `@kcms/plugin-api`, and stories also Storybook. A UI library, such
    as a date picker or a component kit like Radix, is wrapped by a
    design system component (ADR 034). A new library that renders no UI
    is added to that list with its reason here (ARCH-24).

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

-   [x] Which React router should be selected? TanStack Router.
-   [x] Which accessible UI building blocks should the design system use? React
    Aria Components (ADR 034).
-   [x] Which form handling should the design system and the view models use?
    None; view models own the form state (see Libraries).
-   [x] Which chart library should the design system use? uPlot (see
    Libraries).
-   [x] What exact plugin module format and React compatibility policy
    should be adopted? Native ES modules with a build-generated import
    map; React majors change only in a core major that drops the
    previous contract major (ADR 012).

## References

-   012_plugin_frontend_extension_api.md
-   005_shared_hosting_deployment_architecture.md
-   021_public_page_rendering_and_seo.md
-   023_block_type_and_plugin_extension_contract.md
-   026_source_layout.md
-   [TanStack Router code-based routing](https://tanstack.com/router/v1/docs/framework/react/routing/code-based-routing)
-   [TanStack Query](https://tanstack.com/query/v5)
-   [uPlot](https://github.com/leeoniya/uPlot)
-   [uqr](https://github.com/unjs/uqr)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Use TanStack Query      Project stakeholders
                          through the core module
                          `query` (ADR 037)
  2026-12-24              Choose uqr for QR codes Project stakeholders
                          inside the design
                          system
  2026-12-23              Choose uPlot for charts Project stakeholders
                          inside the design
                          system
  2026-12-21              Allow UI libraries only Project stakeholders
                          inside the design
                          system
  2026-12-21              Refer to the design     Project stakeholders
                          system by name
  2026-12-20              Keep form state in view Project stakeholders
                          models without a
                          library
  2026-12-20              Refer to the plugin     Project stakeholders
                          module format of
                          ADR 012
  2026-12-20              Choose React Aria       Project stakeholders
                          Components as the
                          accessible UI building
                          blocks
  2026-12-20              Choose TanStack Router, Project stakeholders
                          TanStack Query, and no
                          state library
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
