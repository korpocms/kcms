# Architecture Enforcement Matrix

**Status:** Working draft. The architecture baseline, tool choices, module
assembly boundary, mandatory cycle checks, plugin boundary, exclusive
resource modules, and the source layout
([ADR 026](./adr/026_source_layout.md)) are agreed. The architecture rules
of both runtimes are implemented; see [Implementation](#implementation).

This document translates the agreed rules from
[ADR 001](./adr/001_application_architecture.md) and the ADRs that build on it
into checks that can run locally and in CI. ADR 026 defines the source layout.
[`dependencies.json`](./dependencies.json) lists every allowed dependency
between its units and is the single source for the generated dependency
rules of both runtimes.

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

The plugin system is deferred: its code, the core plugin discovery and
loader modules, and the plugin contract packages were removed on
2026-12-21 until the boundary is redesigned. `dependencies.json` keeps
their units, and the rules of ARCH-10, ARCH-11, and ARCH-16 stay in
force with their fixtures, so the boundary holds when plugins return.

Publisher tooling in `tools/` is out of scope as well. It builds, indexes,
and signs release packages, runs only on the publisher's machine or in CI,
and is outside both module graphs. ARCH-14 protects that boundary from the
application side.

## Rule Matrix

The Automated in column names the runtimes whose architecture rules
enforce a rule: `PHP` for the rules in `backend/tests/Architecture/Rules`,
`TypeScript` for those in `frontend/tests/architecture/rules`, or `—` when
only review and runtime tests cover it. A runtime that the Scope column
names but the Automated in column leaves out is covered there by review,
generated code checks, or integration tests, as the Enforcement column
says. The rule `EveryMatrixRuleIsEnforced` (ARCH-21) keeps the column
exact.

| ID | Rule | Scope | Enforcement | Automated in |
| --- | --- | --- | --- | --- |
| ARCH-01 | Every production source file in a feature or core module belongs to exactly one layer. A feature root contains only `Presentation`, `Domain`, and `DataAccess` layer directories (case adapted to its platform). | PHP, React/TypeScript, and the design system | Make layer assignment explicit in the source layout; check that first-party source files are covered once and only once by the architecture rules. PHP: the architecture rule `EverySourceFileBelongsToOneUnit` fails for a file in `backend/src` that belongs to no unit of `dependencies.json`, a directory in a feature or core module root that is no layer, and a core module that `dependencies.json` does not declare. TypeScript: the architecture rule `EverySourceFileBelongsToOneUnit` fails for a file in `frontend/src` other than `main.tsx` that belongs to no unit. | PHP, TypeScript |
| ARCH-02 | Layer source dependencies follow L2 → L1 → L0. L2 cannot reference L0, and L1 cannot reference L2. | Each feature, both runtimes | Static dependency rules over imports, names, and type references. | PHP, TypeScript |
| ARCH-03 | An L0 adapter may reference only the L1-owned port and types required to implement it. It cannot reference L1 implementation details. | Each feature, both runtimes | `DataAccess` may use only its feature's `Ports` and `Model` units (allow-list, ARCH-15). | PHP, TypeScript |
| ARCH-04 | A feature may depend on its own code and technical core modules, but not another feature. Core modules cannot depend on feature modules. | PHP and React/TypeScript | Per-module dependency rules. The TypeScript rule `FeaturesCallOnlyOwnOperations` reports every string in `features/<feature>/` that names an API operation `v<n>/<other>.<operation>` of another feature, since an operation name is a dependency the import graph cannot see. | PHP, TypeScript |
| ARCH-05 | A feature facade is its only public business behavior seam; its external model is its public business data contract. Only `app` uses them; features never import another feature, not even its facade or model (ARCH-04). `app` may additionally import designated L2 entrypoints for presentation mounting and routing, and designated extension ports for wiring their implementations. | PHP and React/TypeScript | Give facade/model, L2 entrypoints, and extension ports explicit paths; allow only app the designated paths; forbid all feature-to-feature imports. | PHP, TypeScript |
| ARCH-06 | Each facade receives only the core abstractions it needs and the registered implementations of its own extension ports. It assembles its internal dependency graph through a module-private DI mechanism in its `Assembly` unit. `app` does not construct feature internals or implement extension ports inside a feature; no service locator is exposed to feature code. | PHP and React/TypeScript | Allow-list (ARCH-15): app reaches only `PublicApi`, `Extensions`, and presentation entrypoints; only `PublicApi` and `Assembly` may reference `DataAccess` or core data access types inside the domain layer. That the facade only passes these types on is a review rule. | PHP, TypeScript |
| ARCH-07 | PHP HTML, API, and content presentation paths remain separate L2 adapters inside features. Shared app routing may import these L2 entrypoints. All reach business behavior through feature facades and do not access L0 directly. | PHP | Static L2 dependency rules; later, route-level integration tests cover HTML and JSON responses independently. | PHP |
| ARCH-08 | Internal domain models and external module models are separate, read-only data-class-style models. Only the external model crosses the feature seam; API and UI models remain presentation types. | PHP and React/TypeScript | PHP: models are `final readonly` classes; a change returns a new instance. The architecture rule `DomainModelsAreReadonly` requires this for every class in a feature's `Domain/Model` and every class except the facade in its `Domain/PublicApi`; enums, interfaces, and exceptions are exempt. React/TypeScript: models are types, interfaces, or classes whose properties are all `readonly`, with `readonly T[]` or `ReadonlyArray<T>`, `ReadonlyMap`, `ReadonlySet`, and `Readonly<Record<K, V>>` for collections and no setters; a change creates a new value, for example with object spread. The architecture rule `DomainModelsAreReadonly` requires this for every exported type, interface, and class in a feature's `domain/model` and every one except the facade (named `*Facade`) in its `domain/public-api`; enums and classes that extend `Error` are exempt. Model placement and cross-module references follow from the allow-list (ARCH-15). | PHP, TypeScript |
| ARCH-09 | There must be no dependency cycles between modules or between the units of a module. | PHP and React/TypeScript | A test fails if the declared edges in `dependencies.json` contain a cycle; ARCH-15 keeps the code within those edges. Mandatory in local QA and CI. In PHP, cycles between classes inside one unit are not checked ([ADR 026](./adr/026_source_layout.md)). In TypeScript, the architecture rule `SourceHasNoCycles` also forbids import cycles between files inside one unit, because ES module cycles can break module initialization at runtime. | PHP, TypeScript |
| ARCH-10 | First-party source never references plugin code. Only the core plugin discovery module (PHP) and plugin loader module (TypeScript) may load code from the plugin directory, and only dynamically. | PHP and React/TypeScript | PHP: the architecture rule `OnlyPluginDiscoveryLoadsPlugins` allows `include` and `require` in all four forms only in `PluginDiscovery/Internal`, and the PHPat rule `PluginNamespacesStayInDiscovery` allows references to the plugin namespace `KcmsPlugin` only there. TypeScript: the architecture rule `OnlyPluginLoaderLoadsPlugins` allows imports of modules named `@kcms-plugin/<plugin-id>` and of paths or URLs in a `plugins` directory outside `frontend/src` only in `core/plugin-loader/internal`; `ImportsAreStatic` (ARCH-15) limits dynamic `import()` to that unit and `app/composition`. | PHP, TypeScript |
| ARCH-11 | The plugin contract packages (Composer and npm, ADR 011) are referenced only by `app` and the core plugin discovery and loader modules. Features and other core modules do not depend on them; `app` adapts plugin contract implementations to feature extension ports. | PHP and React/TypeScript | Per-module dependency rules on the contract package namespaces. | PHP, TypeScript |
| ARCH-12 | Outgoing network access is used only in the core networking module; SMTP only in the core `Mail` module ([ADR 031](./adr/031_mail.md)). Server-side code never sends HTTP requests to its own instance ([ADR 024](./adr/024_no_loopback_requests.md)). | PHP and React/TypeScript | PHP static: the architecture rule `OnlyNetworkOpensConnections` allows the functions that open outgoing connections (`curl_*`, `fsockopen`, `pfsockopen`, `stream_socket_client`, `socket_*`, `get_headers`, `ftp_*`) only in `Network/Internal`, and `mail` and `mb_send_mail` only in `Mail/Internal`. It also reports the functions that change stream wrappers (`stream_wrapper_register`, `stream_register_wrapper`, `stream_wrapper_unregister`, `stream_wrapper_restore`) anywhere in `backend/src`; only `backend/bootstrap.php` changes them. The PHPat rules `OnlyNetworkUsesHttpClients` and `OnlyMailUsesPhpMailer` restrict the HTTP client namespaces to `Network/Internal` and the PHPMailer namespace to `Mail/Internal`. TypeScript static: the architecture rule `OnlyNetworkUsesFetch` allows `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, and `navigator.sendBeacon`, also through `window` or `globalThis`, only in `core/network/internal`. PHP runtime: URL stream wrappers removed at startup, client-guard unit tests and the loopback marker check in integration and end-to-end suites (see [Runtime Checks](#runtime-checks)). | PHP, TypeScript |
| ARCH-13 | Browser storage (`localStorage`, `sessionStorage`, IndexedDB) is accessed only in the core browser storage module ([ADR 012](./adr/012_plugin_frontend_extension_api.md)). It holds UI state only, never business or personal data. | React/TypeScript | The architecture rule `OnlyStorageUsesBrowserStorage` allows the globals `localStorage`, `sessionStorage`, and `indexedDB`, also through `window` or `globalThis`, only in `core/storage/internal`. It resolves names with the TypeScript type checker, so a local variable with the same name is not reported. The data policy is a review rule. | TypeScript |
| ARCH-14 | Application code in `backend/src`, `frontend/src`, and `public` never references code in `tools/`; only the release tooling tests in `backend/tests` load it. `tools/` is outside both module graphs and never part of a release package ([ADR 014](./adr/014_package_management_architecture.md)). | PHP, React/TypeScript, and release packages | `tools/release/package.sh` refuses staged contents that include `tools/`; the architecture rule `ReleasePackagesExcludeTools` checks that the script stages no `tools/` path and that the refusal works. The PHPat rule `ApplicationDoesNotUseTools` forbids the `Kcms\Tools` namespace in `backend/src`. The TypeScript architecture rule `ApplicationDoesNotUseTools` forbids imports from `tools/` and from the frontend's `tests/` and `e2e/` directories in `frontend/src`. Planned: forbid `tools/` paths in `public`; a review rule until then. | PHP, TypeScript |
| ARCH-15 | Every dependency between units follows [`dependencies.json`](./dependencies.json). Dependencies it does not list are forbidden. This includes the layers of the design system: a layer uses only the layers it lists, and other units use only its exported layers. | PHP and React/TypeScript | PHPat and ArchUnitTS rules generated from the JSON file; fixtures prove that a forbidden dependency fails and an allowed one passes. The allow-list parsers reject unknown fields, so packages cannot declare layers. In TypeScript, the architecture rule `ImportsAreStatic` keeps every dependency visible to that check: it forbids re-exports (`export … from`), `import()` type expressions, and `require`, and allows a dynamic `import()` only in `app/composition` and `core/plugin-loader/internal`, with a string literal whose target the allow-list permits. Only `core/plugin-loader/internal` may also import a computed specifier, because plugin bundle URLs are known only at runtime. The dependency tables of ADR 026 are generated from the JSON file, and the architecture rule `DependencyTablesMatchAllowList` fails when they are stale. | PHP, TypeScript |
| ARCH-16 | Code in `packages/` never references `backend/src` or `frontend/src`. The design system is used only by feature `views` and `app/presentation`, and never imports the application's routing and server state libraries (`@tanstack/*`). | PHP, React/TypeScript, and packages | PHP: the PHPat rule `PackagesDoNotUseApplicationCode` forbids the package namespaces of `dependencies.json` to depend on other `Kcms` classes. TypeScript: the architecture rule `PackagesDoNotUseApplicationCode` reads the files of the TypeScript packages of `dependencies.json` from disk, forbids imports of files below `frontend/src`, and forbids imports of `@tanstack/*` in `frontend/src/design-system`. The restriction of who uses the design system follows from ARCH-15. | PHP, TypeScript |
| ARCH-17 | Every facade method that reads protected data or changes data checks its permission through the core `Security` module ([ADR 027](./adr/027_identity_and_permissions.md)). Permissions are passed as `Permission` values, never as bare strings. | PHP | Type system: the check accepts only `Permission`. The architecture rule `FacadeMethodsCheckPermissions` requires every public method of a class named `*Facade` in a feature's `Domain/PublicApi`, except the constructor, to call `Security::require()` from `Core/Security/PublicApi` directly in its own body or to carry the `#[Unprotected]` attribute from the same unit. Per-feature facade tests call each protected method without the permission and expect the authorization error. That the right permission is checked, and that `#[Unprotected]` methods are really public, are review rules. | PHP |
| ARCH-18 | Code generated from the OpenAPI spec and the permission catalogs in `backend/src` is never edited by hand and matches its source. API responses match the documented schemas ([ADR 029](./adr/029_spec_first_api.md)). Every operation follows the RPC conventions ([ADR 032](./adr/032_rpc_api_conventions.md)). | PHP and React/TypeScript | `npm run api:check`, run by the CI workflow `API generated code`, composes and bundles the spec, compiles the permission catalogs, regenerates the PHP code, the TypeScript permission constants, and the `openapi-typescript` types in memory, and fails on any difference from the committed files and on generated files without a source; every generated file carries a header naming its source ([tools/openapi](../../tools/openapi/README.md)). Redocly CLI bundles the spec and lints it with its recommended ruleset (`npm run api:lint`). The architecture rule `OperationsFollowRpcConventions` checks the bundled spec and rejects paths outside `/v<n>/<feature>.<operation>`, including plugin paths, methods other than `post`, an `operationId` other than the path without its leading slash, object schemas without `additionalProperties: false`, and JSON Schema keywords, formats, references, and vendor extensions not listed in ADR 029. Planned with the first operations: PHP integration tests validate every API response with `opis/json-schema` against the bundled spec. | TypeScript |
| ARCH-19 | Doctrine classes (`Doctrine\ORM`, `Doctrine\DBAL`, `Doctrine\Migrations`) are used only in feature `DataAccess` layers and the core `Database` module. Entities never leave `DataAccess` ([ADR 006](./adr/006_database_abstraction_and_orm.md)). | PHP | The PHPat rule `DoctrineStaysInDataAccess` restricts the Doctrine namespaces to these units. Entities cannot leave `DataAccess` because ports name only domain types (ARCH-15). | PHP |
| ARCH-20 | Every architecture rule explains itself: it is an architecture rule named like its file, names the matrix rule it enforces in the form `ARCH-NN`, and has a message with every field filled and different bad and good examples. | PHP and React/TypeScript | PHP: the architecture rule `RulesSelfExplain` checks every class in `backend/tests/Architecture/Rules`, whether PHPUnit rule, PHPat test, or PHPStan rule. It creates each without its constructor, so `matrixId()` and `message()` must not depend on configuration. TypeScript: the architecture rule `RulesSelfExplain` checks every module in `frontend/tests/architecture/rules`. Fixtures prove that rules with incomplete messages are reported. | PHP, TypeScript |
| ARCH-21 | Every matrix rule is enforced by at least one architecture rule in each runtime its Automated in column names, and by none in other runtimes. Every architecture rule enforces only rules this matrix lists. | PHP and React/TypeScript | PHP and TypeScript: the architecture rule `EveryMatrixRuleIsEnforced` reads this table and the rules of its own runtime: each rule's matrix ID and the IDs it also enforces, given by the `AlsoEnforces` attribute in PHP and the `alsoEnforces` list in TypeScript. The TypeScript rule loader also refuses a rule whose IDs this table does not list. | PHP, TypeScript |
| ARCH-22 | The design system in `frontend/src/design-system` is layered, named by layer, and feature-agnostic ([ADR 034](./adr/034_design_system.md)). Components of `atoms`, `molecules`, `organisms`, and `templates` are named `Atom*`, `Mol*`, `Org*`, and `Template*`; atoms compose no other component of the design system, and molecules combine at least two atoms. Components vary only through roles, never through `className` or `style`; roles and states live in `roles/` and `state/` folders next to their component. React Aria, Radix, vanilla-extract, and uPlot stay hidden behind its props, Lucide behind the glyphs of `icons/glyphs.ts`, and uPlot behind `AtomPlot` ([ADR 002](./adr/002_frontend_technology_stack.md)). Which layer may use which is ARCH-15. | Design system | The architecture rules `AtomicComponentsUseLayerPrefix`, `AtomsDoNotComposeOtherAtoms`, `MoleculesCombineAtLeastTwoAtoms`, `RolesLiveInRolesFolder`, `StatesLiveInStateFolder`, `RolesCarryNoFeatureData`, `DesignSystemIsFeatureAgnostic`, `ComponentsDoNotAcceptClassNameOrStyle`, and `DesignSystemHidesItsLibraries` read the files of `frontend/src/design-system` with the type checker of the app's tsconfig. Components are the exported PascalCase functions of its `.tsx` files that are no stories. Role files export only unions of string literals. Feature words are the feature directory names of both runtimes in singular and plural, matched word by word against path segments, exported names, prop names, and role values. Props must not contain `className`, `style`, `UNSAFE_className`, `UNSAFE_style`, an index signature, DOM attribute types, or a type declared in React Aria, Radix, vanilla-extract, or uPlot. Above the atoms, only the React Aria containers listed in ADR 034 may be imported, in `root` only `I18nProvider`, `RouterProvider` (ADR 050), and `react-aria/PortalProvider`, and `@vanilla-extract/*` only in `*.css.ts` files. Lucide (`lucide`, `lucide-*`, `@lucide/*`) may be imported only in `icons/glyphs.ts`, and uPlot (`uplot`) only in `atoms/plot/plot.ts`. | TypeScript |
| ARCH-23 | Every visual value comes from a token. In the design system, only `primitives/` holds literal values; components style themselves in `*.css.ts` files with the tokens of `tokens/contract.css.ts` and never set inline styles. Above the atoms, text, controls, links, and media are rendered only through atoms. The screen spacing tokens are used only in templates, and templates never use the element spacing tokens ([ADR 034](./adr/034_design_system.md)). | Design system | The architecture rules read the files of `frontend/src/design-system` from disk. `StylesUseTokens` forbids, outside `primitives/`, strings in `*.css.ts` files that contain a colour (`#hex`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, or a named colour in `color-mix()`), a length with a unit (`px`, `rem`, `em`, `vh`, `vw`, `ch`, `pt`), or a gradient, numbers other than 0 and 1 as style values, and the `style` attribute in `*.tsx` files; template literals count as strings, percentages are allowed. `ComponentsAboveAtomsUseAtoms` forbids the HTML elements that atoms wrap, such as `span`, `p`, headings, `label`, `input`, `button`, `a`, `img`, and `svg`, in the `*.tsx` files of `molecules/`, `organisms/`, and `templates/`; structural elements such as `div`, `section`, `ul`, and `li` are allowed. `ScreenPaddingIsOnlyUsedInTemplates` allows `vars.space.screen` only in `templates/`, and `TemplatesPadWithScreenRoles` forbids `vars.space.element` there; both follow property and element access, destructuring, aliases within a file, and computed keys that can reach the group. Values computed at runtime and tokens passed on as whole objects are a review rule. | TypeScript |
| ARCH-24 | Views compose only the design system ([ADR 034](./adr/034_design_system.md)). The components of feature views and `app/presentation` render only components of the design system, never their own elements or styles; every screen fills itself with a template; and views branch on their state only with an exhaustive `switch`, so a new state case is a type error in every view that shows it. Outside the design system, the frontend uses no UI library: it imports only the npm packages ADR 002 approves. | React/TypeScript | The architecture rules check the `.tsx` files of the `views` unit of every feature and of `app/presentation`, except stories and the files of a `messages/` folder, with the type checker of the app's tsconfig. `ViewsUseDesignSystemComponents` forbids intrinsic HTML and SVG elements, `className` and `style` attributes, and imports of style sheets (`*.css`, `*.css.ts`), `@vanilla-extract/*`, React Aria, and layers of the design system that it does not export, such as `primitives` and `tokens`; the last also fails ARCH-15. `ScreensUseTemplates` follows the JSX of every entry screen to the view components it renders and requires each of them, and every `*Page` component in `app/presentation`, to return an element of a `Template*` component from the `templates` layer of the design system in every return statement. `ViewsBranchOnlyWithExhaustiveSwitch` forbids `if`, the conditional operator `?:`, the logical and, or, and nullish coalescing operators with their compound assignments, and `default` clauses in `switch`, and requires every component to declare its return type, so TypeScript reports a missing case as TS2366. Iterating with `.map` is allowed. `AppUsesOnlyApprovedLibraries` checks every file of `frontend/src` outside `frontend/src/design-system` and forbids imports of npm packages other than `react`, `react-dom`, `@tanstack/react-query`, `@tanstack/react-router`, and `@kcms/plugin-api`, in `*.stories.tsx` files also `storybook` and `@storybook/*`, and in `*.test.ts` files also `vitest`. | TypeScript |
| ARCH-25 | Text the user sees comes from message catalogues ([ADR 034](./adr/034_design_system.md)). Views choose their texts from the catalogues of their feature's `presentation/messages`, or `app/presentation/messages`, through the core `i18n` module; view models and their state carry no user-facing text. | React/TypeScript | The architecture rule `PresentationTextComesFromMessages` checks the same files as ARCH-24 and forbids JSX text with a letter, string literals with a letter as JSX children, and string or template literals inside a JSX attribute, also inside an object or array passed there, where the type checker expects a `string` or a union with `string`, such as `ReactNode`. Literals of a string-literal union, such as a role like `appearance="primary"`, are allowed. That view models use no messages follows from ARCH-15. Text built elsewhere in a view and passed through a variable, and the wording of the catalogues, are a review rule. | TypeScript |
| ARCH-26 | Every component and view is previewed and tested: every story of the design system is compared with committed screenshot baselines. | React/TypeScript and the design system | The architecture rule `StoriesAreScreenshotTested` requires the Storybook preview to set `parameters.screenshot` to `{ widths: "natural" }`, and allows a story or meta to set `screenshot` only to an object literal whose `widths` are `"natural"` or an array literal of 390 and 1280, so no story turns its screenshots off. Stories of views, of the design system templates, and of `*Page` components in `app/presentation` (files named `*-page.stories.tsx`) set `[390, 1280]` in their meta and never narrow it. `npm run test:visual` compares every story under `src/design-system` in the Playwright Docker image and fails on any changed pixel; until 2027-01-01, stories of features and `app/presentation` run their play functions and axe but are not compared, because their screens still change too often (ADR 034); from that date on every story is compared again; CI runs it in the Frontend quality workflow. The architecture rule `EveryComponentHasStories` requires every exported component of the `atoms`, `molecules`, `organisms`, and `templates` of the design system, every exported component of a feature view, and every `*Page` component in `app/presentation` to have a stories file `<file>.stories.tsx` next to its file; for every prop declared with a union of string literals from a `roles/` or `state/` folder, that stories file must contain every literal of the union. Updating baselines without a reviewed, intentional visual change is a review rule. | TypeScript |
| ARCH-27 | The UI meets WCAG 2.2 AA wherever it can be checked automatically. | React/TypeScript and the design system | The architecture rule `TokenPairsMeetContrast` imports the light and dark theme values and the colour pairs of `frontend/src/design-system/tokens/contrast.ts` and fails for every pair below its minimum in either theme with the primary colour and the grey of any brand of `primitives/brand.ts`: 4.5:1 for text, 3:1 for outlines, focus indicators, and other non-text items. The architecture rule `StoriesFailOnAccessibilityViolations` requires the Storybook preview to set `parameters.a11y.test` to `"error"` and forbids any story or meta to change that mode, set `a11y.disable`, or set `a11y.manual`; `npm run test:storybook` then runs axe on every story in both themes. The end-to-end tests run axe with `@axe-core/playwright` and the WCAG 2.0, 2.1, and 2.2 A and AA tags on the application page in the light and the dark colour scheme, and fail on any violation; CI runs them against both database engines. Criteria that cannot be checked automatically, such as meaningful names, reading order, and keyboard flows, are a review rule. | TypeScript |
| ARCH-28 | Screens are built from the screen patterns ([ADR 034](./adr/034_design_system.md)). The `templates` layer of the design system holds only the templates listed under Screen patterns: `TemplateAppShell`, `TemplateCenteredContent`, `TemplateCollection`, `TemplateEmbedded`, `TemplateFeed`, `TemplateProfile`, and `TemplateSettings`. A new template is added to that list first, in the change that builds it. | Design system | The architecture rule `TemplatesAreListed` reads the files of `frontend/src/design-system/templates` and requires every file to lie in the folder of a listed template, its name in kebab-case without the prefix, such as `centered-content/`, and every exported component of its `.tsx` files to be a listed template. Not every listed template has to exist. Together with `ScreensUseTemplates` (ARCH-24), every screen uses one of them. Whether a template's layout matches its pattern is a review rule. | TypeScript |
| ARCH-29 | Only app workflows lend permissions ([ADR 027](./adr/027_identity_and_permissions.md)). `Security::delegate()` of `Core/Security/PublicApi` is called only in `App/Workflows`. It lends the caller of one use case the permissions that the steps in other features check, only if the caller holds the permission of the use case, never a permission reserved for administrators, and only for the duration of the call. | PHP | The architecture rule `OnlyWorkflowsDelegatePermissions` reports every call of `delegate()` on a `Security` value outside the unit `app:workflows`. `Security` refuses permissions marked `adminOnly` at runtime, which its unit test covers. An integration test per delegating workflow runs the use case with only the permission of the use case. That each lent permission belongs to a step of the use case is a review rule. | PHP |
| ARCH-30 | Nothing is called a role ([ADR 027](./adr/027_identity_and_permissions.md)). Permissions come from administrators, always granted permissions, and groups; application code, comments, messages, and API specs never speak of roles. | PHP, React/TypeScript, and the API specs | The architecture rule `NothingIsCalledARole` reads the files of `backend/src`, `public`, and `frontend/src` except `frontend/src/design-system` and `public/app`, splits words at camel case, and reports the words `role` and `roles` and every word containing the German `Rolle`. It allows Testing Library queries (`…ByRole`), the types declared in the `roles/` folders of the design system and import paths into it, `role` before `directory` or `directories` (the role directories of ADR 014), the German idiom `keine Rolle`, and words such as `rolled`, `scroller`, and `Kontrolle`. The design system keeps its own meaning of role (ARCH-22). ADRs and PRDs are not checked, so they can record that roles were removed. | PHP |
| ARCH-31 | Only bugs are thrown ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). Application code throws only `Unrecoverable` from `Core/Result/PublicApi` or a subclass of it; everything a caller could react to is returned as a typed failure. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | The architecture rule `ThrowOnlyUnrecoverable` checks the type of every `throw` expression, rethrows included. Whether an error is really a bug and not a failure is a review rule. Tests and `tools/` may throw freely. | PHP |
| ARCH-32 | Exceptions are caught by their specific type ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). Application code catches only exception types of PHP and of libraries, never `\Throwable`, `\Exception`, `\Error`, `Unrecoverable`, or another KCMS type. Only the crash handler `Kernel::guard` in `App/Composition` catches everything. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | The architecture rule `CatchOnlyVendorExceptions` checks the types of every `catch` clause outside `Kernel::guard`. That the caught type is the specific one the call declares is a review rule. | PHP |
| ARCH-33 | Every checked exception is caught in the function that triggers it ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). Application code has no `@throws` tags. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | PHPStan checks exceptions (`backend/phpstan.neon`): every exception except `Unrecoverable` and `\Error` is checked, with `missingCheckedExceptionInThrows` and `tooWideThrowType`; tests and `tools/` are exempt from `missingType.checkedException`. The architecture rule `NoThrowsTags` forbids `@throws`, `@phpstan-throws`, and `@psalm-throws` in the PHPDoc of every function, method, closure, and property hook, so PHPStan reports every checked exception that escapes a function or method. PHPStan does not check closures this way: the Doctrine work that the `DoctrineWork` classes run in closures is caught by their `run()`. An exception that a library throws without declaring it is not reported; it ends in the crash handler. | PHP |
| ARCH-34 | A return type that contains a failure has one of three shapes ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)): the failure type `XFailure` alone, `?XFailure` with `null` for success, or the union of `XFailure` and one success type `T` that is not `null`. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | The architecture rule `FailureReturnShapesAreAllowed` checks the return type, PHPDoc included, of every method and named function whose return type contains a type that implements `Failure`: it allows one failure type and at most one other type; a template type counts as one type. Closures, arrow functions, and property hooks are not checked. | PHP |
| ARCH-35 | Failures are sealed values ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). A failure is an enum, a `final readonly` class, or an interface marked `@phpstan-sealed`, each implementing or extending `Failure`. It holds no free text and never nests another failure. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | The architecture rule `FailureTypesAreSealedValues` checks every class, enum, and interface that implements or extends `Failure`: classes are `final readonly`, interfaces carry `@phpstan-sealed`, and PHPStan then rejects other implementations. It forbids `string` properties named `message`, `detail`, `details`, or `reason`, and properties whose type is a failure or contains one as a union member or array value. Free text under other names is a review rule. | PHP |
| ARCH-36 | Failures cannot be discarded ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). Every method and function whose return type contains a failure carries `#[\NoDiscard]`. Application code has no `(void)` casts. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | The architecture rule `FailureResultsCannotBeDiscarded` requires `#[\NoDiscard]` on every method and named function, private and interface methods included, whose return type, PHPDoc included, contains a failure, and forbids `(void)` casts. PHPStan then reports every call that discards the result. Tests may use `(void)`. | PHP |
| ARCH-37 | Each failure type belongs to one function ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). A failure type, and each variant of a sealed failure interface, is returned by one public or protected function only; a method that implements or overrides another counts as that function. Private methods may return the failure, or a variant of it, of the method they serve. | PHP application code: `backend/src`, `backend/bin`, `backend/bootstrap.php`, `backend/migrations`, and `public` | The PHPStan collector `FailureOwners` collects the failure types that every public or protected method and every named function returns, with the variants of sealed failure interfaces, and the topmost parent or interface method each method implements or overrides. The architecture rule `EachFailureBelongsToOneFunction` reports every declaration whose failure type or variant another function returns too. The naming `<Function>Failure` is a review rule. | PHP |
| ARCH-38 | API requests are JSON; only operations registered as uploads take `multipart/form-data`, and they take nothing else ([ADR 032](./adr/032_rpc_api_conventions.md)). Uploads pass the same body, Origin, and authentication checks as every other operation. | PHP | Whether an operation is an upload is an argument of `OperationRegistry::register()` at runtime, so no static rule can see it. PHP runtime: `OperationRegistry::dispatch()` answers `415 Unsupported Media Type` to a multipart request for any other operation and to any other request for an upload, before the operation's controller is created; `ApiRouter` applies the Origin check and authentication to every request first. The unit tests `OperationRegistryTest` and `ApiRouterTest` prove both (see [Runtime Checks](#runtime-checks)). | — |
| ARCH-39 | Features never add top-level routes ([ADR 041](./adr/041_content_delivery_entry.md)). The web root `public/` holds only `index.php` for public pages and the entries `api/`, `content/`, `dav/`, and `feeds/`, and the root `.htaccess` passes exactly these directories and the built app `app/` to their own front controllers. A feature that delivers content registers a prefix below `/content/` through a `ContentEntry` of core `Http` instead. | PHP and the web root | The architecture rule `WebRootHasOnlyKnownEntries` lists the names directly in `public/`, ignoring the generated `app/`, `kcms-paths.php`, and `kcms-setup-code.php`, and compares them and the pass-through rule of `public/.htaccess` with the agreed entries. `ContentRouter` refuses a prefix registered twice at runtime, which `ContentRouterTest` proves. The PHPStan rule `ContentEntriesStayInPresentationContent` reports every class that implements `ContentEntry` outside the `feature:presentation.content-entry` unit; that such an entry reaches its feature only through its facade follows from the dependency rules of that unit (ARCH-07). The paths below `/dav/` ([ADR 046](./adr/046_contacts_sync.md)) belong to `DavServer` of core `Dav`, those below `/dav/files/` ([ADR 052](./adr/052_files_over_webdav.md)) to its `DavTreeServer`; a feature adds a collection through a `DavCollection` and directories with files through a `DavTree`. That a `DavCollection` or `DavTree` lies in the `feature:presentation.dav-entry` unit, whose dependency rules let it reach its feature only through its facade, is checked by review. | PHP |
| ARCH-40 | Only the core query module uses TanStack Query ([ADR 037](./adr/037_typed_failures_instead_of_exceptions.md)). View models and `app` load and change server data through its hooks and its cache, which give typed states and outcomes. | React/TypeScript | The architecture rule `OnlyQueryUsesReactQuery` allows references to `@tanstack/react-query` and its subpaths only in `core/query`. It counts static, type, and dynamic imports, `import()` type expressions, re-exports, and `require`. The allow-list (ARCH-15) cannot express this, because it governs no npm packages other than the plugin contract. | TypeScript |

## Tool Fit

### PHP

- **PHPStan** runs at level 10 over `backend/src`, `backend/tests`,
  `public`, and `tools`, with checked exceptions for the application
  code (ARCH-33).
- **PHPat** expresses the namespace dependency rules as a PHPStan
  extension, so they run with `composer analyse`. See the
  [PHPat rules](https://www.phpat.dev/documentation/rules/) and
  [project guidance](https://www.phpat.dev/project-guidelines/).
  `UnitsDependOnlyOnAllowedUnits` builds one PHPat rule per unit from
  `dependencies.json`; further PHPat rules restrict namespaces for
  ARCH-10, ARCH-12, ARCH-14, ARCH-16, and ARCH-19.
- PHPat checks individual dependency rules, not cycles. No maintained PHP
  tool was found that checks cycles and fits the PHPStan setup, so cycle
  freedom follows from the acyclic allow-list (ARCH-09). A custom PHPStan
  rule based on [collectors](https://phpstan.org/developing-extensions/collectors)
  can add class-level cycle checks if they are ever needed.
- PHPat checks class-level dependencies, not calls to global functions,
  language constructs, or class modifiers. Custom PHPStan rules cover these
  checks. They extend `MessageRule` from `tools/architecture/src/PhpStan`,
  which reports every error with the rule's full message and the
  identifier `kcms.<ruleName>`, and checks only the configured source
  tree. The failure rules of ADR 037 (ARCH-31 to ARCH-37) extend
  `ApplicationCodeRule` and check the application code in
  `kcms.applicationPaths` instead: `backend/src`, `backend/bin`,
  `backend/bootstrap.php`, `backend/migrations`, and `public`. URLs in
  filesystem functions cannot be detected statically; removing the URL
  stream wrappers at startup covers them at runtime
  ([ADR 024](./adr/024_no_loopback_requests.md)).
- Checks of files, configuration, and runtime behavior rather than PHP
  source, such as the allow-list cycle check, are PHPUnit tests.

### React / TypeScript

- **`ts-arch` (`tsarch`)** can express file/folder dependency and cycle
  checks, but its latest published release is 5.4.1 from December 2024. The
  project has open reports about TypeScript path resolution and Vitest/Bun
  support. That maintenance and resolution risk makes it a weak fit for a
  new baseline. See its [release history](https://github.com/ts-arch/ts-arch/releases)
  and [open issues](https://github.com/ts-arch/ts-arch/issues).
- **ArchUnitTS (`archunit`) is selected** for the React/TypeScript graph. It supports
  layer and file dependency rules, cycle checks, custom rules, and can be
  used with Vitest. The rules use its dependency graph
  (`extractGraph`) and report through the shared assertions instead of
  its Vitest matcher, so every failure prints the rule's full message. See
  the
  [ArchUnitTS documentation](https://github.com/LukasNiessen/ArchUnitTS),
  [package page](https://www.npmjs.com/package/archunit), and its
  [Vitest 5 support issue](https://github.com/LukasNiessen/ArchUnitTS/issues/105).
- Biome and TypeScript's compiler remain responsible for linting,
  formatting, and type checking; they do not replace dependency-architecture
  rules.
- Rules about global APIs or syntax rather than imports cannot be
  expressed in ArchUnitTS. They are architecture rules that inspect the
  code with the TypeScript compiler API, sharing one program per tsconfig,
  and report violations with the same message format and fixtures as the
  other rules. A Biome restricted-globals rule was considered for ARCH-13,
  but it does not see accesses through `window` or `globalThis` and would
  report in a different format.
- **Redocly CLI** bundles the composed OpenAPI spec in `tools/openapi/dist/`
  and lints it with its recommended ruleset only. The ARCH-18 conventions are not written as
  Redocly configurable rules: the architecture rule
  `OperationsFollowRpcConventions` in `frontend/tests/architecture/rules/api/`
  bundles the spec with `@redocly/openapi-core` and checks the result, so it
  reports violations with the same message format and fixtures as the other
  rules.

## Runtime Checks

Some rules cannot be proven from source references alone. These checks run
in the existing test suites rather than in the static architecture suites:

The loopback marker and the client guard are added together with the
core networking module.

- **ARCH-12 loopback marker:** the core networking module marks outgoing
  requests, and the front controller answers marked incoming requests with
  `508 Loop Detected`. Integration and end-to-end suites fail on any `508`
  response or logged loopback event. This also catches loopbacks through
  plugins that use the plugin context.
- **ARCH-12 stream wrappers:** every front controller requires
  `backend/bootstrap.php` first, which removes the `http`, `https`, `ftp`,
  and `ftps` stream wrappers. The architecture rule
  `FrontControllersRemoveUrlWrappers` runs each front controller in its own
  PHP process and fails if one of them is still registered afterwards.
- **ARCH-38 uploads:** `OperationRegistryTest` proves that a multipart
  request reaches only an operation registered with `upload: true`, and
  that such an operation refuses JSON; `ApiRouterTest` proves that a
  multipart request without the instance's Origin is refused before
  authentication. `RequestTest` reads uploads from `FormFile` fixtures,
  because PHP fills `$_FILES` only for real uploads.
- **ARCH-12 client guard:** unit tests prove that the networking module
  rejects the instance's own origins and loopback or private addresses,
  including after redirects.

## Selected Tooling

- PHP: PHPat with PHPStan for dependency rules, custom PHPStan rules for
  checks PHPat cannot express, and PHPUnit for checks outside PHP source.
- React/TypeScript: ArchUnitTS for the dependency graph and the TypeScript
  compiler API for checks it cannot express, run with Vitest.
- OpenAPI spec: Redocly CLI for bundling and its recommended ruleset, and
  a TypeScript architecture rule for ARCH-18.
- Both architecture suites run in the normal local and CI checks, with no
  separate dependency container or production runtime requirement.

## Implementation

Each runtime keeps the shared infrastructure apart from the rules:

| | PHP | TypeScript |
| --- | --- | --- |
| Infrastructure | `tools/architecture/src` | `frontend/tests/architecture/infrastructure` |
| Rules | `backend/tests/Architecture/Rules/<Topic>/` | `frontend/tests/architecture/rules/<topic>/` |
| Fixtures | `backend/tests/Architecture/Fixtures` | `frontend/tests/architecture/fixtures` |
| Commands | `composer analyse`, `composer test` | `npm run test:architecture` |

### Adding a Rule

1. Give the rule a row in the [matrix](#rule-matrix), or extend an
   existing row, and name the runtimes in its Automated in column.
2. Add one rule per file, named as a sentence that states what holds, such
   as `OnlyNetworkOpensConnections.php` (PHP, declaring the class of
   that name) or `only-network-uses-fetch.ts` (TypeScript, default-exporting
   an `ArchitectureRule` named `OnlyNetworkUsesFetch`).
3. Implement `ArchitectureRule`: `matrixId()` (TypeScript: `matrixId`)
   returns the row's ID, and `message()` (TypeScript: `message`) returns a
   `LintRuleMessage` with what the rule says, why it exists, how to fix a
   violation, and a bad and a good example. Every failure prints this
   message with the concrete violations. A rule that also enforces other
   rows lists them with the `AlsoEnforces` attribute (PHP) or the
   `alsoEnforces` list (TypeScript). The message must not depend on
   constructor arguments, because `RulesSelfExplain` creates PHP rules
   without their constructor.
4. Choose the kind of rule:
   - **PHPat test** for a namespace dependency rule: a class with a
     `#[TestRule]` method, registered as a `phpat.test` service in
     `backend/phpstan/architecture.neon`.
   - **PHPStan rule** for calls, language constructs, or modifiers: a
     class that extends `MessageRule`, registered as a
     `phpstan.rules.rule` service in the same file.
   - **PHPUnit rule** for files, configuration, or runtime behavior: a
     test case that extends `ArchitectureTestCase` and reports only
     through `assertNoViolations()` and `assertViolationsFound()`.
   - **TypeScript rule:** a module whose `check()` returns the violations
     for a check context. The loader finds it on disk; no registration is
     needed.
5. PHPat tests and PHPStan rules live in the PHPUnit test directory but
   are not test cases: add each file as an `<exclude>` of the
   `architecture` test suite in `backend/phpunit.xml`.
6. Prove the rule with fixtures: add allowed and forbidden cases, each with
   a comment saying which, and list the exact violations it must report.
   PHPStan-based rules run on `Fixtures/src` and list their violations in
   `Fixtures/expected/<RuleName>.json`; `FixturesTest` compares them.
   PHPUnit rules check their own fixture in a second test method.
   TypeScript rules run on `fixtures/` and list their violations in
   `fixtures/expected/<rule-name>.json`.
7. Run the commands of the runtime. The meta rules `RulesSelfExplain`
   (ARCH-20) and `EveryMatrixRuleIsEnforced` (ARCH-21) fail when the
   message is incomplete or the matrix and the rules disagree.

## Deferred Details

- The plugin directory path and the plugin namespace convention. The ARCH-10
  rules assume `KcmsPlugin\<PluginId>\` in PHP, and in TypeScript the
  module name `@kcms-plugin/<plugin-id>` and a directory named `plugins`,
  until an ADR settles it.
- ARCH-14 does not yet check `public` for `tools/` paths; a review rule
  until then.
- The ARCH-18 checks of API responses are added with the first
  operations.
- The ARCH-12 loopback marker and client guard are added with the core
  networking module.
- Whether TypeScript models may hold `Date`. `DomainModelsAreReadonly`
  (ARCH-08) allows it, although a `Date` can be changed in place, until
  the frontend libraries and the date representation of the API are
  chosen.
