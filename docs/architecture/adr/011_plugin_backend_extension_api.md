# ADR 011: Plugin Backend Extension API

-   **Number:** 011
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md)

**Deferred:** The implementation of this decision was removed on
2026-12-21. It returns once the plugin boundary is redesigned for typed
failures instead of exceptions.

## Context

Plugins need to contribute backend behavior such as API routes,
application services, event handlers, permissions, and workflows without
editing core files.

Communication runs in two directions. Plugins contribute things the CMS
calls later: API routes, permissions, navigation, migrations, and
blocks. Plugins also use what the CMS provides: their own storage,
persistence, logging, the current user and permission checks, settings,
and some business data.

ADR 009 places plugin code outside the first-party module graph defined
in ADR 001. Plugins are developed outside the core repository and
installed into a dedicated plugin directory. The API therefore has to
be usable without referencing core internals, while the core keeps its
own module boundaries.

## Decision Drivers

-   Provide stable backend extension points.
-   Keep plugin code organized and discoverable.
-   Centralize routing and authorization.
-   Avoid direct coupling to internal core implementation details.
-   Keep feature facades and models free to change without breaking
    plugins.
-   Give plugins only the services they are entitled to.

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

### Option 4: Shared dependency injection container

Plugins receive the core container and fetch any registered service.

**Advantages:**

-   Plugins can use any core service without API design work.

**Disadvantages:**

-   Acts as a service locator; ADR 001 forbids exposing one to feature
    code.
-   Every internal service becomes an implicit, unversioned contract.

### Option 5: Direct access to feature facades

Plugins call feature facades and use their external models.

**Advantages:**

-   No adapter code for business data.

**Disadvantages:**

-   Feature facades become a compatibility promise to third parties
    and can no longer change freely.

## Decision

Provide an explicit, versioned backend extension API. Plugins register
supported contributions through CMS-provided interfaces rather than
modifying core files or relying on arbitrary filesystem scanning.

**Discovery.** The core reads plugin manifests from the installation's
dedicated plugin directory. Each manifest names exactly one entry
class. Only plugins that are enabled through the lifecycle in ADR 013
are loaded and registered for the current execution cycle. No other
plugin files are included by convention.

**Entry point.** The entry class implements a contract interface. The
core calls it with a registrar and a plugin context.

**Plugin context.** The plugin context provides core services that are
already bound to the plugin's identity: its storage namespace (ADR
019), a logger tagged with the plugin ID, its migration namespace (ADR
008), its settings, permission checks, and a template renderer for its
own templates (ADR 028). Plugins do not receive the
core dependency injection container and cannot look up arbitrary core
services. A plugin assembles its own internal objects however it
chooses. Plugins never call the instance's own HTTP API from server-side
code; the plugin context and curated contracts provide that access
in-process (ADR 024).

**Contributions.** The registrar records contributions; the `app`
module wires them into the application:

-   API routes are mounted under `/api/plugins/<plugin-id>/` and pass
    through the same authentication, validation, and authorization
    pipeline as core routes. Below that prefix they follow the RPC
    conventions of ADR 032: `v<n>/<area>.<operation>`, versioned per
    operation.
-   Permissions and navigation entries go to the corresponding core
    registries.
-   Block types go to the block registry defined in ADR 023. Their
    renderers return the contract's HTML type, which plugins create only
    through the template renderer (ADR 028).

**Business data.** Plugins never call feature facades or use feature
external models directly. The extension API provides curated,
versioned contracts that adapt feature facades, for example a read-only
member query. The adapters are implemented in `app` or a dedicated
module beside it. New contracts are added only when a concrete plugin
needs them.

**Feature extension ports.** A feature may own an extension port: an
interface in its domain layer that plugins implement, such as a block
type for the website feature. `app` collects the registered
implementations and passes them to the feature facade's constructor.
The extension API defines a matching versioned contract that plugins
implement, and `app` adapts those implementations to the feature's
port. Plugins never reference the feature, and features never depend on
the contract packages, so each side can change independently. ADR 001's facade assembly
rule permits facades to receive these implementations.

**Contract packages.** The extension API is published as separately
versioned packages: a Composer package with the PHP interfaces and
contract types, and an npm package with the TypeScript types and host
API for frontend bundles (ADR 012). The core implements these packages.
Plugins depend on them during development and declare the supported
contract version in their manifest, which the lifecycle checks before
enabling a plugin.

**Contract versions.** The contract has its own semantic version,
independent of the core version. The Composer and the npm package always
carry the same version, because a plugin declares one contract version.
A minor version adds to the contract; a major version removes or changes
something. A core release may implement several contract majors at
once, through adapters side by side. When a new contract major is
released, its release notes state how long the previous major stays
supported, chosen for what changed. That support window is a promise
about release planning, not a runtime check: a contract major is
dropped only in a core major release after its window has passed, and
ADR 014 decides what happens to plugins that still need it.

**No lifecycle hooks.** Plugins never run code of their own at a
lifecycle transition, such as install, enable, update, disable, or
uninstall. Lifecycle behavior is declarative:

-   Tables and seed data come from migrations, which run inside the
    update window with its snapshot and rollback (ADR 018).
-   Contributions come from the registrar, which runs only for enabled
    plugins, so disabling needs no code.
-   Deleting plugin data on request is done by the core, which knows
    the plugin's table prefix, migration history, and storage namespace
    (ADRs 008 and 019).

Hook code could have effects that no snapshot covers, such as written
files or sent mail, and a hook that fails halfway would leave a state
the core cannot describe or roll back. Contracts about business data,
such as the personal-data eraser of ADR 008, are not lifecycle hooks.

**Event listeners** are not part of the first release. They require an
event mechanism that the application architecture does not yet define.

The extension API is a support and compatibility boundary, not a
security boundary (ADR 009). Only behavior that goes through it is
supported.

## Rationale

Explicit registration makes plugin behavior inspectable, testable, and
compatible with package installation and updates.

The plugin context follows the same pattern ADR 001 defines for feature
facades: a module receives only the core abstractions it needs and
assembles its own internals, with no service locator. Binding services
to the plugin identity enforces the storage and migration ownership
rules of ADRs 008 and 019 by construction.

Curated business-data contracts keep the versioned surface small and
deliberate. Feature facades remain internal seams that can change with
the core, while plugins depend only on contracts that are versioned for
them.

Separate contract packages give plugin developers something to build
and type-check against without the core source, and make the
compatibility declaration in the manifest meaningful.

## Consequences

### Positive Consequences

-   Stable integration boundary.
-   Centralized route and permission registration.
-   Plugins can be enabled or disabled through lifecycle management.
-   Plugin-owned storage, logging, and migrations are scoped by
    construction.
-   Core features can change internally without breaking plugins.

### Negative Consequences / Trade-offs

-   Extension APIs need documentation and compatibility guarantees.
-   Registration and bootstrapping add framework code.
-   Business-data adapters must be written and versioned for each
    contract offered to plugins.
-   Contract packages need their own release process and versioning
    policy.

### Neutral Consequences

-   The first release can offer a small API and add contracts as plugin
    needs emerge.
-   Exact interface names and package names will be defined during
    implementation.

## Implementation Notes

-   Registries for the first release: API routes and handlers,
    permissions, navigation metadata, and migrations. The block type
    registry follows with the block-based page editor (ADR 023).
-   Plugins do not register public page routes. Public-page block
    renderers are registered through the contract in ADR 023.
-   Registration runs on every request for enabled plugins; keep entry
    classes cheap and avoid work at registration time.
-   A failure while registering a plugin should mark the plugin as
    failed and leave the rest of the request working, following the
    graceful-degradation rule in ADR 001.
-   First-party source never references plugin code statically. Plugin
    code enters only through discovery and registration.

### Contract 0.1.0 (proposed overnight, pending review)

The first contract version is implemented in `packages/plugin-api-php`
(namespace `Kcms\PluginApi`, Composer package `kcms/plugin-api`). The core
ships it in `backend/vendor`, as a path package mirrored at release
time, and checks `requires.contract` against the version it implements.

-   `Plugin::register(Registrar, PluginContext)` is the entry point.
-   `Registrar` records `apiOperation()`, `permission()`, and
    `navigation()`. Permission names must start with `<plugin-id>.`;
    navigation paths lie below `/plugins/<plugin-id>`; operations
    may only name permissions the plugin declares.
-   `PluginContext` offers the plugin ID, a PSR-3 logger with the channel
    `plugin:<id>`, the storage directory `storage/plugins/<id>/`,
    `isGranted()`, `requirePermission()`, and `database()`.
-   `PluginDatabase` is plain SQL with positional parameters and
    `table()`, which adds the prefix `plugin_<id>_`. It exposes no
    Doctrine types. Settings and the template renderer are not part of
    0.1.0.
-   Handlers receive a `PluginRequest` (decoded JSON body, opaque user
    reference) and return the JSON object of the `200` response.
    `PluginError`, `PluginNotFound`, and `PermissionDenied` become
    problem details.
-   A plugin whose manifest, requirements, entry class, or registration
    fails is logged and marked `failed` in the registry; it is not
    loaded again until an administrator enables it again.
-   Plugin IDs equal to the prefix of a first-party permission, such as
    `access`, are rejected, so plugin permissions cannot collide with
    feature permissions (ADR 027).

## Security Considerations

Plugin registration must not bypass access controls. Treat plugin PHP as
fully privileged application code and require trusted installation
sources. Validate plugin IDs before using them in route prefixes,
storage namespaces, or migration namespaces. The plugin context's scoping
prevents accidental cross-plugin access but does not contain malicious
code (ADR 009).

## Open Questions

-   [x] Should plugins use a shared dependency injection container?
    No. Plugins receive a scoped plugin context.
-   [x] Which lifecycle hooks are necessary and which should be
    prohibited? None are necessary, and all are prohibited for good;
    lifecycle behavior is declarative.
-   [x] Which curated business-data contracts belong in the first
    release? None. Plugins get the plugin context only. The first
    contract, for example for files or members, is designed together
    with the first plugin that needs it.
-   [x] How do contract package versions relate to core release
    versions? Independently; the support window of an old contract
    major is decided with each new major (see Contract versions).
-   [x] Which event mechanism should be introduced when event listeners
    are needed? Deferred to the ADR that introduces event listeners,
    together with their first use case. It must respect ADRs 005, 024,
    and 001: no long-running processes, no loopback requests, and no
    feature that knows plugins.

## References

-   001_application_architecture.md
-   009_plugin_architecture.md
-   012_plugin_frontend_extension_api.md
-   013_plugin_lifecycle_and_dependencies.md
-   023_block_type_and_plugin_extension_contract.md
-   024_no_loopback_requests.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Call the pages feature  Project stakeholders
                          Website (ADR 023)
  2026-12-21              Mark the implementation Project stakeholders
                          as deferred
  2026-12-21              Record contract 0.1.0   Project stakeholders
                          (proposed overnight,
                          pending review)
  2026-12-20              Prohibit lifecycle      Project stakeholders
                          hooks; ship no business
                          contracts at first;
                          defer events; version
                          the contract on its own;
                          postpone block types
  2026-12-20              Add the template        Project stakeholders
                          renderer to the plugin
                          context
  2026-12-20              Follow the RPC          Project stakeholders
                          conventions of ADR 032
                          below the plugin prefix
  2026-12-07              Define discovery,       Project stakeholders
                          plugin context, curated
                          business contracts,
                          feature extension
                          ports, and contract
                          packages; defer events
  2026-12-07              Reference the loopback  Project stakeholders
                          rule in ADR 024
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
