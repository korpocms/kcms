# Architecture Enforcement Matrix

**Status:** Working draft. The architecture baseline, tool choices, module
assembly boundary, and mandatory cycle checks are agreed. TypeScript directory
casing and the exact source layout remain open.

This document translates the agreed rules from
[ADR 001](./adr/001_application_architecture.md) into checks that can run
locally and in CI. It does not choose folder names or namespaces. Those must
make the public feature surface and layer assignment unambiguous when the
source layout is designed.

Static dependency checks inspect source references and imports. They provide
an enforceable proxy for the intended dependency structure, but do not prove
runtime call flow. Runtime behavior belongs in integration tests for each
delivery path.

## Rule Matrix

| ID | Rule | Scope | Enforcement |
| --- | --- | --- | --- |
| ARCH-01 | Every production source file in a feature or core module belongs to exactly one layer. A feature root contains only `Presentation`, `Domain`, and `DataAccess` layer directories (case adapted to its platform). | PHP and React/TypeScript | Make layer assignment explicit in the source layout; check that first-party source files are covered once and only once by the architecture rules. |
| ARCH-02 | Layer source dependencies follow L2 → L1 → L0. L2 cannot reference L0, and L1 cannot reference L2. | Each feature, both runtimes | Static dependency rules over imports, names, and type references. |
| ARCH-03 | An L0 adapter may reference only the L1-owned port and types required to implement it. It cannot reference L1 implementation details. | Each feature, both runtimes | Explicit allowlist for port contracts and their signature types; broad L0 → L1 imports are forbidden. |
| ARCH-04 | A feature may depend on its own code and technical core modules, but not another feature. Core modules cannot depend on feature modules. | PHP and React/TypeScript | Per-module dependency rules. |
| ARCH-05 | A feature facade is its only public business behavior seam; its external model is its public business data contract. `app` may additionally import designated L2 entrypoints for presentation mounting and routing. Other features cannot import another feature's presentation or implementation. | PHP and React/TypeScript | Give facade/model and L2 entrypoints explicit paths; allow app presentation code only the designated L2 paths; allow feature-to-feature imports only facade/model. |
| ARCH-06 | Each facade receives only the core abstractions it needs and assembles its internal dependency graph through a module-private DI mechanism. `app` does not construct feature internals; no service locator is exposed to feature code. | PHP and React/TypeScript | Allow app to construct facades from core abstractions; keep internal assembly private and constrain its dependencies explicitly. |
| ARCH-07 | PHP HTML and API presentation paths remain separate L2 adapters inside features. Shared app routing may import these L2 entrypoints. Both reach business behavior through feature facades and do not access L0 directly. | PHP | Static L2 dependency rules; later, route-level integration tests cover HTML and JSON responses independently. |
| ARCH-08 | Internal domain models and external module models are separate, read-only data-class-style models. Only the external model crosses the feature seam; API and UI models remain presentation types. | PHP and React/TypeScript | Static checks for model placement, read-only state, and cross-module references. Exact checks depend on the chosen model implementation. |
| ARCH-09 | There must be no dependency cycles within or between feature/core modules. | PHP and React/TypeScript | Dependency-graph cycle checks; mandatory in local QA and CI. |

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

## Selected Tooling

- PHP: use PHPat with PHPStan and run its rules as part of PHP analysis.
- React/TypeScript: use ArchUnitTS with the existing Vitest setup.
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
- Architecture test fixtures that prove forbidden imports fail and allowed
  port imports pass.
