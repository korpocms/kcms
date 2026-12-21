# ADR 012: Plugin Frontend Extension API

-   **Number:** 012
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md);
    [034_design_system.md](./034_design_system.md)

**Deferred:** The implementation of this decision was removed on
2026-12-21. It returns once the plugin boundary is redesigned for typed
failures instead of exceptions.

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
separate contract in ADR 023.

**Module format.** Plugin bundles are native ES modules. The loader
imports a bundle's entry with a dynamic `import()` of the URL from the
plugin metadata. Shared libraries, such as React, are resolved through
an import map in the SPA's HTML page:

-   The bundle keeps bare imports such as `import { useState } from
    "react"`; the plugin build marks shared libraries as external.
-   The import map points those names at the core's own copies, so a
    plugin component runs on the same React as the application around
    it. Two copies of React would break hooks and context.
-   The set of shared libraries is fixed for each core build, so the
    core build generates the import map and emits each shared library
    as a separate, stably named file. `@kcms/ui` is imported by subpath
    (ADR 034), so the map has a prefix entry for `@kcms/ui/` and the
    build emits one file per exported module. No server-side work is
    needed.
-   A proof confirms the Vite configuration before implementation.

Module federation was not chosen: it adds a bundler-specific runtime
and ties core and plugins to one bundler plugin, for flexibility in
sharing dependencies that a fixed set does not need.

**Shared libraries.** Only libraries that must exist once per page are
shared: `react`, `react-dom`, `react/jsx-runtime`, `@kcms/ui`, and the
host API. Plugins bundle every other library, such as a data-loading or
chart library, as a private copy; nothing of it crosses into the core,
so the core can change its own libraries freely.

The versions of shared libraries are part of the contract. The npm
contract package declares them as peer dependencies, so plugins are
built against the right versions. `@kcms/ui` is not an npm package while
plugins are built in this repository: they resolve it to the design
system's source, which always has the core's version. A minor upgrade of a shared library
fits a contract minor. A major upgrade requires a new contract major,
and because a page runs only one copy of each shared library, it
happens only in a core major release that also drops the previous
contract major. The backend may support two contract majors side by
side (ADR 011); the frontend cannot.

**UI components.** The design system lives in
`frontend/src/design-system/` (ADR 034); plugins import it as
`@kcms/ui/<layer>/…`, which the import map resolves. Plugins may use the
exports of these layers: icons, atoms, molecules, and organisms. They build
their screens from the same forms, tables, and dialogs as the core.
Templates and the root stay internal: plugin routes render inside the
application shell, which the core provides. Tokens and primitives are
not exported at all (ADR 034).
Every exposed component is part of the contract, so a breaking change
to its props follows the rules for shared library majors above.

**Static files.** The plugin's `frontend/` and `assets/` role
directories (ADR 010) are copied into the web root at
`/app/plugins/<plugin-id>/<version>/` when the plugin is installed or
updated, as the core does with its own `public/` role (ADR 014). The
copy is part of the activation switch (ADRs 017 and 018) and is removed
on uninstall. The web server delivers the files statically; because the
version is part of the path, they are sent as immutable. Block assets
on public pages use the same URLs (ADR 023); that is a reference to a
file, not a public route owned by the plugin. Plugin code itself stays
in the `kcms/` directory, which denies all HTTP access (ADR 025).

**Discovery.** The SPA learns about plugins only from backend metadata
for enabled plugins (ADR 011). A single core loader module imports
plugin bundles dynamically. No other first-party code references plugin
code.

**Entry point.** Each bundle exports one registration function. The
loader calls it with a registrar and a host API.

**Host API.** The host API provides services scoped to the plugin:

-   An API client bound to `/api/plugins/<plugin-id>/`.
-   Route and navigation registration.
-   Browser storage scoped to the plugin and the signed-in user, with a
    session store that is cleared when the tab closes and a local store
    that persists until logout.
-   The current user's permissions, for UI visibility only.

Plugins receive no access to the application's global state.

**Browser storage.** The core stores plugin data under a namespace for
the plugin and user. It deletes all plugin data on logout and a
plugin's data when the plugin is uninstalled. If browser storage is
unavailable or fails, reads return no value and writes are ignored.
Browser storage holds only UI state, such as filters, collapsed panels,
and unsent drafts. Business and personal data, such as member or
address data, is never stored in the browser; data that must persist
goes through the plugin's backend.

**Business data.** Plugins get business data from their own API routes
or from the curated contracts defined in ADR 011, never from feature
modules.

**Feature extension ports.** A frontend feature may own an extension
port that plugins implement, such as the block editor component in ADR
023. `app` wires the registered implementations into the feature, as
defined in ADR 001.

**Contract package.** The host API and its types ship in the versioned
npm contract package defined in ADR 011.

**Failure isolation.** A bundle that fails to load or register marks
the plugin as failed. Its routes render an error boundary, and the rest
of the application keeps working.

## Rationale

Runtime loading meets the shared-hosting constraint while allowing
plugins to contribute pages and navigation independently of core
releases.

The host API follows the plugin context in ADR 011: plugins receive
services already scoped to them instead of reaching into the core
application. Scoped browser storage prevents key collisions and lets
the core remove plugin data on logout and uninstall, which matters on
shared computers where member data must not outlive a session.

## Consequences

### Positive Consequences

-   Plugins can add UI without rebuilding the core SPA.
-   Frontend assets can be shipped in plugin archives.
-   Plugin UI remains integrated with the CMS navigation.
-   A failing plugin bundle does not take down the application.
-   Plugin browser data is removed on logout and uninstall.

### Negative Consequences / Trade-offs

-   Runtime compatibility and shared dependency management are
    non-trivial.
-   A faulty plugin bundle can still affect the SPA runtime in ways an
    error boundary does not catch, such as global side effects.
-   The host API is another versioned surface to maintain.

### Neutral Consequences

-   Plugins should use documented public UI APIs rather than importing
    private core modules.
-   Requests the SPA makes after loading plugin metadata are browser
    requests, not loopback requests as defined in ADR 024.

## Implementation Notes

-   The backend exposes metadata for enabled plugins, including
    frontend entry points, the contract version, and compatibility
    information.
-   The `/app/` application registers plugin routes and navigation
    through the registrar. These are authenticated application routes,
    not public page URLs.
-   The frontend extension API is versioned through the npm contract
    package; plugin manifests declare the supported version (ADR 011).
-   Render each plugin route inside its own error boundary.
-   First-party code accesses browser storage only through the same core
    storage module.
-   **Shared library build (proposed overnight, pending review).** A
    proof confirmed the Vite configuration. The build tooling module
    `frontend/vite/shared-libraries.ts` adds one build entry per shared
    module and writes the import map into the built `index.html`:
    -   `react`, `react/jsx-runtime`, `react-dom`, and `react-dom/client`
        are CommonJS packages; a generated module re-exports their named
        exports as an ES module.
    -   Each shared entry file is a thin facade over the chunks the
        application itself imports, so the page loads one copy of each
        library. Files are named after the library with a content hash,
        such as `assets/shared/react-<hash>.js`; only the import map
        refers to them.
    -   The map lists every `@kcms/ui` module of the layers icons,
        atoms, molecules, and organisms by its exact subpath instead of
        one `@kcms/ui/` prefix entry. A prefix entry would need files
        served under their source names ending in `.tsx`, without a
        content hash and with a JavaScript media type configured for
        them. Exact entries also keep templates and the root out of
        reach of plugins.
    -   The build emits a single stylesheet, linked from `index.html`,
        so styles of `@kcms/ui` modules that only plugins use are loaded
        too.
    -   The host API package `@kcms/plugin-api` joins the list of shared
        modules when it exists.
    -   The dev server emits none of this; plugin bundles need the built
        application. Storybook builds its own page and drops the plugin.
    -   Verified in Chromium with `vite preview`: a separately built
        plugin, with React and `@kcms/ui` external, rendered inside the
        page, read a context the host created with the mapped `react`,
        kept hook state, and used a styled `@kcms/ui` button; one React
        renderer registered. The same plugin with React bundled in
        failed to render.
-   **Loader and host API, contract 0.1.0 (proposed overnight, pending
    review).**
    -   `@kcms/plugin-api` (`packages/plugin-api-ts`) exports the types
        `PluginRegister`, `PluginRegistrar`, `PluginHost`, and their
        parts, plus `contractVersion` and the identity helper
        `definePlugin`. Because it has runtime exports, it is a shared
        module of the import map. Its peer dependencies name the shared
        library versions.
    -   The registrar registers pages only: `route(path, component)`
        for `/app/plugins/<id><path>`, matched exactly, `/` being the
        plugin's start page. Navigation entries come from the plugin's
        backend (ADR 011), which filters them by permission, so the
        frontend has no second navigation registration.
    -   The frontend `Packages` feature reads
        `v1/packages.plugins.frontend`; `app/plugins` passes the result
        to `core/plugin-loader`, which imports each entry URL and calls
        its default export with a registrar and a host. Core code never
        depends on a feature, so the loader does not call the operation
        itself.
    -   Plugins load once per signed-in user, cached in the query cache
        that is cleared at logout. A plugin whose bundle fails to load
        or whose register function throws is marked failed; its pages
        show an error inside the shell. The plugin route's error
        component is the error boundary for render errors.
    -   Without an import map in the page, as under the Vite dev server,
        plugins are not loaded, and their pages say that they need the
        built app. Navigation entries still show.
    -   `core/storage` keeps plugin data under
        `kcms.plugin.<id>.<user hash>.<key>` in session and local
        storage. The user part is a hash of the e-mail address, so the
        address is not in the keys. Logout deletes every key with the
        prefix `kcms.plugin.`; a per-plugin clear exists for uninstall.
    -   The manifest's `frontend.entry` is relative to the frontend role
        directory, whose content a plugin builds into `frontend/dist/`.
        In the Docker built-app environment, Apache serves `dist/` of
        linked plugins at `/app/plugins/<id>/<version>/` through an
        alias, standing in for the activation copy.

## Security Considerations

Only load bundles from installed and trusted plugin packages. Enforce
backend authorization independently of frontend route visibility;
permissions in the host API control visibility only. Consider CSP and
do not grant plugins access to global application state.

Plugin bundles run on the same origin as the application. A plugin can
still access browser storage directly, so the scoped storage service is
a convention and cleanup mechanism, not a security boundary (ADR 009).
Checks that plugins use only the host API belong in plugin-side
tooling.

## Open Questions

-   [x] Use native ES modules, import maps, or another module federation
    approach? Native ES modules, with shared libraries resolved through
    an import map that the core build generates (see Module format).
-   [x] How will React and shared UI dependencies be versioned and
    deduplicated? Deduplicated by the import map; their majors change
    only in a core major that drops the previous contract major (see
    Shared libraries).
-   [x] What happens when a plugin bundle fails to load? The plugin is
    marked failed and its routes show an error boundary.
-   [x] Which shared UI components does the host API expose to plugins?
    The exports of the `@kcms/ui` layers icons through organisms, not
    templates or the root (see UI components).
-   [x] How do plugins share the host's single runtime instance of
    `@kcms/ui` (ADR 034), so they use the same components, theme, and
    React Aria context instead of bundling their own copy? Through the
    import map, which resolves `@kcms/ui/` to the host's copy (see
    Module format and Shared libraries).

## References

-   001_application_architecture.md
-   002_frontend_technology_stack.md
-   009_plugin_architecture.md
-   010_plugin_package_structure.md
-   011_plugin_backend_extension_api.md
-   023_block_type_and_plugin_extension_contract.md
-   024_no_loopback_requests.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Mark the implementation Project stakeholders
                          as deferred
  2026-12-21              Name the location of    Project stakeholders
                          the design system
                          behind @kcms/ui
  2026-12-21              Record the loader, the  Project stakeholders
                          host API, and plugin
                          storage of contract
                          0.1.0 (proposed
                          overnight, pending
                          review)
  2026-12-21              Record the shared       Project stakeholders
                          library build from the
                          Vite proof (proposed
                          overnight, pending
                          review)
  2026-12-20              Keep plugin code in the Project stakeholders
                          denied directory

  2026-12-20              Load plugin bundles as  Project stakeholders
                          ES modules with an
                          import map; share a
                          fixed set of libraries
                          and UI layers; copy
                          static files to the
                          web root
  2026-12-20              Align the plugin UI     Project stakeholders
                          layers with ADR 034
  2026-12-20              Add the shared @kcms/ui Project stakeholders
                          runtime instance as an
                          open question
  2026-12-07              Define discovery, host  Project stakeholders
                          API, scoped browser
                          storage, extension
                          ports, contract
                          package, and failure
                          isolation
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
