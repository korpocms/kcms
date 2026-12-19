# Architecture Enforcement Matrix

**Status:** Working draft. The architecture baseline, tool choices, module
assembly boundary, mandatory cycle checks, plugin boundary, and exclusive
resource modules are agreed. TypeScript directory casing and the exact source
layout remain open.

This document translates the agreed rules from
[ADR 001](./adr/001_application_architecture.md) and the ADRs that build on it
into checks that can run locally and in CI. It does not choose folder names or
namespaces. Those must make the public feature surface and layer assignment
unambiguous when the source layout is designed.

Static dependency checks inspect source references and imports. They provide
an enforceable proxy for the intended dependency structure, but do not prove
runtime call flow. Runtime behavior belongs in integration tests for each
delivery path.

## Scope

The rules cover first-party source only: the `core`, feature, and `app`
modules of the PHP and React/TypeScript graphs.

Plugin code is out of scope. Plugins live in the installation's plugin
directory, are discovered at runtime, and conform to the plugin contract
defined in [ADR 009](./adr/009_plugin_architecture.md),
[ADR 011](./adr/011_plugin_backend_extension_api.md), and
[ADR 012](./adr/012_plugin_frontend_extension_api.md). Plugin conformance is
checked by plugin development tooling and package validation, not by these
rules. The rules below protect the boundary from the first-party side.

Publisher tooling in `tools/` is out of scope as well. It builds, indexes,
and signs release packages, runs only on the publisher's machine or in CI,
and is outside both module graphs. ARCH-14 protects that boundary from the
application side.

## Rule Matrix

| ID | Rule | Scope | Enforcement |
| --- | --- | --- | --- |
| ARCH-01 | Every production source file in a feature or core module belongs to exactly one layer. A feature root contains only `Presentation`, `Domain`, and `DataAccess` layer directories (case adapted to its platform). | PHP and React/TypeScript | Make layer assignment explicit in the source layout; check that first-party source files are covered once and only once by the architecture rules. |
| ARCH-02 | Layer source dependencies follow L2 → L1 → L0. L2 cannot reference L0, and L1 cannot reference L2. | Each feature, both runtimes | Static dependency rules over imports, names, and type references. |
| ARCH-03 | An L0 adapter may reference only the L1-owned port and types required to implement it. It cannot reference L1 implementation details. | Each feature, both runtimes | Explicit allowlist for port contracts and their signature types; broad L0 → L1 imports are forbidden. |
| ARCH-04 | A feature may depend on its own code and technical core modules, but not another feature. Core modules cannot depend on feature modules. | PHP and React/TypeScript | Per-module dependency rules. |
| ARCH-05 | A feature facade is its only public business behavior seam; its external model is its public business data contract. `app` may additionally import designated L2 entrypoints for presentation mounting and routing, and designated extension ports for wiring their implementations. Other features cannot import another feature's presentation, extension ports, or implementation. | PHP and React/TypeScript | Give facade/model, L2 entrypoints, and extension ports explicit paths; allow app only the designated paths; allow feature-to-feature imports only facade/model. |
| ARCH-06 | Each facade receives only the core abstractions it needs and the registered implementations of its own extension ports. It assembles its internal dependency graph through a module-private DI mechanism. `app` does not construct feature internals or implement extension ports inside a feature; no service locator is exposed to feature code. | PHP and React/TypeScript | Allow app to construct facades from core abstractions and port implementations; keep internal assembly private and constrain its dependencies explicitly. |
| ARCH-07 | PHP HTML and API presentation paths remain separate L2 adapters inside features. Shared app routing may import these L2 entrypoints. Both reach business behavior through feature facades and do not access L0 directly. | PHP | Static L2 dependency rules; later, route-level integration tests cover HTML and JSON responses independently. |
| ARCH-08 | Internal domain models and external module models are separate, read-only data-class-style models. Only the external model crosses the feature seam; API and UI models remain presentation types. | PHP and React/TypeScript | Static checks for model placement, read-only state, and cross-module references. Exact checks depend on the chosen model implementation. |
| ARCH-09 | There must be no dependency cycles within or between feature/core modules. | PHP and React/TypeScript | Dependency-graph cycle checks; mandatory in local QA and CI. |
| ARCH-10 | First-party source never references plugin code. Only the core plugin discovery module (PHP) and plugin loader module (TypeScript) may load code from the plugin directory, and only dynamically. | PHP and React/TypeScript | Forbid references to the plugin namespace and plugin directory paths; allow dynamic includes or `import()` of plugin entry points only in the discovery and loader modules. |
| ARCH-11 | The plugin contract packages (Composer and npm, ADR 011) are referenced only by `app` and the core plugin discovery and loader modules. Features and other core modules do not depend on them; `app` adapts plugin contract implementations to feature extension ports. | PHP and React/TypeScript | Per-module dependency rules on the contract package namespaces. |
| ARCH-12 | Outgoing network access is used only in the core networking module. Server-side code never sends HTTP requests to its own instance ([ADR 024](./adr/024_no_loopback_requests.md)). | PHP | Static: restrict HTTP client classes and network functions to the networking module. Runtime: client-guard unit tests and the loopback marker check in integration and end-to-end suites (see [Runtime Checks](#runtime-checks)). |
| ARCH-13 | Browser storage (`localStorage`, `sessionStorage`, IndexedDB) is accessed only in the core browser storage module ([ADR 012](./adr/012_plugin_frontend_extension_api.md)). It holds UI state only, never business or personal data. | React/TypeScript | Lint rule restricting the storage globals, with an exception for the storage module. The data policy is a review rule. |
| ARCH-14 | Application code in `backend/src`, `frontend/src`, and `public` never references code in `tools/`; only the release tooling tests in `backend/tests` load it. `tools/` is outside both module graphs and never part of a release package ([ADR 014](./adr/014_package_management_architecture.md)). | PHP, React/TypeScript, and release packages | Not automated yet; a review rule until then. Planned: forbid the `Kcms\Tools` namespace and `tools/` paths in the application rule sets, and let the package build fail if a package contains `tools/`. |

## Tool Fit

### PHP

- **PHPStan** already runs at level 10. Its current configuration analyzes
  `../public` and `tests`, but not `backend/src`; include the implemented
  source tree when feature modules are added.
- **PHPat** fits the PHP rules: it is a PHPStan extension, can express
  namespace dependency constraints, and supports generated rule sets for
  repeated module policies. It can run with the existing PHPStan command.
  See the [PHPat rules](https://www.phpat.dev/documentation/rules/) and
  [project guidance](https://www.phpat.dev/project-guidelines/).
- PHPat is not installed yet. Adding it and defining the concrete namespaces
  should happen after the source layout is agreed.
- PHPat checks class-level dependencies, not calls to global functions.
  ARCH-12 restricts functions such as `curl_*`, `fsockopen`, and
  `stream_socket_client`, so it needs a call-restriction rule as well. A
  PHPStan extension for disallowed calls with per-path exceptions, or a small
  custom PHPStan rule, fits; choose one when ARCH-12 is implemented. URL-opening
  filesystem calls cannot always be detected statically, so the runtime marker
  check remains necessary.

### React / TypeScript

- **`ts-arch` (`tsarch`)** can express file/folder dependency and cycle
  checks, but its latest published release is 5.4.1 from December 2024. The
  project has open reports about TypeScript path resolution and Vitest/Bun
  support. That maintenance and resolution risk makes it a weak fit for a
  new baseline. See its [release history](https://github.com/ts-arch/ts-arch/releases)
  and [open issues](https://github.com/ts-arch/ts-arch/issues).
- **ArchUnitTS (`archunit`) is selected** for the React/TypeScript graph. It supports
  layer and file dependency rules, cycle checks, custom rules, and can be
  used with Vitest. Its dedicated Vitest matcher currently requires Vitest
  globals; the generic `check()` API can be used instead to keep the
  project's explicit Vitest imports. Verify compatibility with the current
  Vitest 5 version in a small proof before adopting the matcher. See the
  [ArchUnitTS documentation](https://github.com/LukasNiessen/ArchUnitTS),
  [package page](https://www.npmjs.com/package/archunit), and its
  [Vitest 5 support issue](https://github.com/LukasNiessen/ArchUnitTS/issues/105).
- Biome and TypeScript's compiler remain responsible for linting,
  formatting, and type checking; they do not replace dependency-architecture
  rules.
- ARCH-13 restricts global APIs, not imports, so ArchUnitTS cannot express
  it. Use Biome's restricted-globals rule with an override for the storage
  module.

## Runtime Checks

Some rules cannot be proven from source references alone. These checks run
in the existing test suites rather than in the static architecture suites:

- **ARCH-12 loopback marker:** the core networking module marks outgoing
  requests, and the front controller answers marked incoming requests with
  `508 Loop Detected`. Integration and end-to-end suites fail on any `508`
  response or logged loopback event. This also catches loopbacks through
  plugins that use the plugin context.
- **ARCH-12 client guard:** unit tests prove that the networking module
  rejects the instance's own origins and loopback or private addresses,
  including after redirects.

## Selected Tooling

- PHP: use PHPat with PHPStan and run its rules as part of PHP analysis. Add a
  call-restriction rule for ARCH-12.
- React/TypeScript: use ArchUnitTS with the existing Vitest setup. Use Biome
  for ARCH-13.
- Keep both architecture suites in the normal local/CI QA commands, with
  no separate dependency container or production runtime requirement.

Tool integration is deferred until the source layout gives the rules
concrete feature, layer, and public-surface paths to inspect.

## Deferred Details

- TypeScript directory casing; PHP layer directories use PascalCase matching
  namespace/path segments.
- Exact source paths beneath the three feature layer directories.
- The internal DI assembly mechanism and how its allowed dependency edges fit
  the cycle rule.
- The exact internal domain-model mutation API and how its read-only state is
  represented in each language.
- The plugin directory path, the plugin namespace convention, and the names
  of the plugin discovery, loader, networking, and browser storage modules.
- The call-restriction tool for ARCH-12.
- Architecture test fixtures that prove forbidden imports fail and allowed
  port imports pass.
