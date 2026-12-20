# ADR 026: Source Layout and Dependency Allow-List

-   **Number:** 026
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [028_server_side_rendering.md](./028_server_side_rendering.md)

## Context

ADR 001 defines the module graphs of the PHP backend and the React
frontend: `core` modules, feature modules with three layers, and an `app`
module that composes them. The
[architecture enforcement matrix](../architecture-enforcement.md) turns
these rules into checks, but checks need concrete paths. Until now the
source layout, the TypeScript directory casing, and the place of the
module-private dependency injection (DI) were open.

The rules also need a single list of which code may depend on which.
Spread over prose in several ADRs, such a list drifts, and nothing would
notice when an edit introduces a dependency cycle.

## Decision Drivers

-   Every rule in the matrix must map to paths a tool can check.
-   Dependencies must be free of cycles, and that must be checked
    automatically, not assumed.
-   Both runtimes should share one shape, so the rules are learned once.
-   UI must be renderable from fixed states without requests, as with
    previews in mobile development.
-   No library choice should be forced by the layout.

## Considered Options

### Option 1: Layout described in prose only

Describe directories and allowed dependencies in this ADR and write the
architecture tests by hand.

**Advantages:**

-   No extra file format.

**Disadvantages:**

-   The PHP and TypeScript tests and the documentation can drift apart.
-   Cycles in the intended dependencies are found only by review.

### Option 2: Layout plus a machine-readable allow-list

Describe the layout here and record every allowed dependency in one JSON
file. The architecture tests of both runtimes generate their rules from
it, and a test fails if the declared dependencies contain a cycle.

**Advantages:**

-   One authoritative source for documentation and both test suites.
-   Cycle freedom of the intended structure is checked on every run.

**Disadvantages:**

-   The test suites need a small generator for their rules.

### Option 3: Third-party cycle and layer tools per runtime

Use a dedicated dependency tool per runtime with its own configuration
format.

**Advantages:**

-   Less custom code.

**Disadvantages:**

-   Two configurations to keep in sync. No maintained PHP tool was found
    that checks cycles and fits the existing PHPStan setup.

## Decision

Adopt option 2.

### Repository layout

```text
backend/src/                  PHP, namespace Kcms\, PascalCase
├── App/
│   ├── Composition/          builds core modules, facades, and entrypoints
│   ├── Presentation/         routing through core Http interfaces
│   ├── Workflows/            use cases and adapters that span features
│   └── Plugins/              plugin registration and contract adapters
├── Core/<Module>/
│   ├── PublicApi/
│   └── Internal/
└── Features/<Feature>/
    ├── Presentation/
    │   ├── Api/              <Feature>ApiEntry at the root, internals below
    │   ├── Media/            <Feature>MediaEntry at the root (only Files)
    │   └── Html/             <Feature>HtmlEntry at the root,
    │       ├── ViewModels/       block renderers: facade → state
    │       └── Views/            state classes and Latte templates
    ├── Domain/
    │   ├── PublicApi/        facade and external model
    │   ├── Internal/
    │   │   └── Assembly/     module-private DI
    │   ├── Ports/            interfaces DataAccess implements
    │   ├── Extensions/       interfaces app and plugins implement
    │   └── Model/            internal domain model
    └── DataAccess/

frontend/src/                 TypeScript, kebab-case
├── app/{composition,presentation,workflows,plugins}/
├── core/<module>/{public-api,internal}/
└── features/<feature>/
    ├── presentation/
    │   ├── entry/            screens mounted by app
    │   ├── view-models/
    │   └── views/
    ├── domain/{public-api,internal/assembly,internal,ports,extensions,model}/
    └── data-access/

packages/                     outside both module graphs
├── ui/                       design system, @kcms/ui
├── plugin-api-php/           plugin contract, Kcms\PluginApi
└── plugin-api-ts/            plugin contract and host API, @kcms/plugin-api

api/                          OpenAPI spec, outside both module graphs (ADR 029)
```

Each directory above is a **unit**. A source file belongs to the unit
with the longest matching path, so `Internal/Assembly/` is its own unit
and not part of `Internal/`. A unit can also cover only the files
directly in its directory; it then takes precedence over a unit with the
same path that covers everything below it. The TypeScript graph uses kebab-case for
directories. Feature and core module names follow the casing of their
runtime.

### Dependency allow-list

[`docs/architecture/dependencies.json`](../dependencies.json) is the
authoritative list of allowed dependencies between units, for both
runtimes. Every dependency it does not list is forbidden. A unit may
always use code in its own unit.

-   `feature:` references from a feature unit mean the same feature. From
    an `app` unit they mean any feature. A feature never references
    another feature.
-   `core:<Module>` means that module's `PublicApi`. Core `Internal`
    directories are never visible outside their module.
-   `core:layer:<layer>` means all core modules of that layer, except
    modules marked `restricted`, which must be named explicitly.
-   Within a core module, `PublicApi` may use `Internal`, never the other
    way round. Both may use the modules listed in `uses` and the packages
    listed in `packages`. Only the plugin discovery and loader modules
    list the plugin contract package (ARCH-11).

The tables below summarize the list. If they disagree with the JSON
file, the JSON file applies.

**Feature units** (own feature only):

| Unit | May use |
| --- | --- |
| Entry: files directly in PHP `Api` | `Api` subdirectories, own `PublicApi`, core presentation, cross-cutting |
| Subdirectories of PHP `Api` | own `PublicApi`, core presentation, cross-cutting |
| Entry: files directly in PHP `Html` | own `Html/ViewModels`, `PublicApi`, core presentation, cross-cutting |
| PHP `Html/ViewModels` | own `Html/Views`, `PublicApi`, core presentation, cross-cutting |
| PHP `Html/Views` | core `Rendering` only |
| Entry: files directly in PHP `Media` | `Media` subdirectories, own `PublicApi`, core presentation, cross-cutting |
| Subdirectories of PHP `Media` | own `PublicApi`, core presentation, cross-cutting |
| `presentation/entry` (TS) | own `view-models`, `views`, `public-api`, cross-cutting |
| `presentation/view-models` (TS) | own `views`, `public-api`, cross-cutting |
| `presentation/views` (TS) | `@kcms/ui` only |
| `PublicApi` | own `Assembly`, `Internal`, `Extensions`, `Model`, core data access, cross-cutting |
| `Internal/Assembly` | own `Internal`, `Ports`, `Extensions`, `Model`, `DataAccess`, core data access, cross-cutting |
| `Internal` | own `Ports`, `Extensions`, `Model`, cross-cutting |
| `Ports` | own `Model` |
| `Extensions`, `Model` | nothing |
| `DataAccess` | own `Ports`, `Model`, core data access, cross-cutting |

**App units** (any feature):

| Unit | May use |
| --- | --- |
| `Composition` | other app units, feature `PublicApi`, `Extensions`, and presentation entries, all core layers except restricted modules, plugin contract |
| `Presentation` | PHP: `Workflows`, core presentation, cross-cutting; no feature code. TS: `Workflows`, feature `presentation/entry`, cross-cutting, `@kcms/ui` |
| `Workflows` | feature `PublicApi`, `Extensions`, cross-cutting |
| `Plugins` | feature `PublicApi`, `Extensions`, plugin discovery or loader, cross-cutting, plugin contract |

`App/Workflows` also holds adapters that implement one feature's
extension port with another feature's facade, such as event data for the
pages feature's calendar block.

Nothing depends on `Composition` except the front controllers in
`public/` and the frontend entry file. `App/Presentation` reaches
business behavior only through feature entries and workflows; it does
not call facades itself.

### PHP presentation entries

Each PHP delivery path of a feature has exactly one entry class, placed
directly in its directory; everything else lives in subdirectories and is
private to the feature:

```text
Features/Members/Presentation/
├── Api/
│   ├── MembersApiEntry.php
│   ├── Controllers/
│   └── Models/
└── Html/
    ├── MembersHtmlEntry.php
    ├── ViewModels/
    └── Views/
```

-   An API entry implements a route registration interface of core
    `Http`. It registers the feature's API routes and creates each
    controller only when its route is hit.
-   Only the pages feature routes public URLs (ADR 021) and renders
    blocks (ADR 023); its HTML entry registers the public page route and
    receives plugin block renderers as core `Rendering` interfaces.
-   PHP HTML follows the same split as the frontend (ADR 028): view
    models in `Html/ViewModels/` call the facade and produce a state;
    views in `Html/Views/` are readonly state classes and templates that
    render only that state. `Html` holds no other subdirectories.
-   `App/Composition` creates each entry with its facade and passes the
    entries to `App/Presentation` as core `Http` interfaces, so
    `App/Presentation` references no feature code.
-   The TypeScript graph keeps a separate `presentation/entry/` unit,
    because a frontend feature has only one delivery path.

### Starting core modules

| PHP module | TS module | Layer | Uses |
| --- | --- | --- | --- |
| `Clock` | `clock` | cross-cutting | nothing |
| `Logging` | `logging` | cross-cutting | PHP: `Clock`, `Configuration`; TS: `clock` |
| `Security` | | cross-cutting | `Logging` (ADR 027) |
| `Configuration` | | data access | nothing |
| `Database` | | data access | `Configuration`, `Logging`, `Clock`; provides the entity manager (ADR 006) |
| `Network` | `network` | data access | PHP: `Configuration`, `Logging`, `Clock`; TS: `logging` |
| `Storage` | `storage` | data access | PHP: `Configuration`, `Logging`, `Clock`; TS: `logging` |
| `Scheduler` | | data access | `Configuration`, `Logging`, `Clock`, `Database` (ADR 033) |
| `Mail` | | data access | `Configuration`, `Logging`, `Clock`, `Database`, `Rendering` (ADR 031) |
| `PluginDiscovery` | `plugin-loader` | data access, restricted | PHP: `Configuration`, `Storage`, `Logging`; TS: `network`, `logging` |
| `Http` | | presentation | `Configuration`, `Logging`, `Clock`, `Security` |
| `Rendering` | | presentation | `Logging` (ADR 028) |

Cross-cutting modules may be used by every layer. Further core modules,
for example migrations, signatures, archives, or scheduling, are added to
the allow-list when they are introduced. Package management and updates
are features, not core modules.

### Facades and models

-   A facade is a plain class (PHP) or a plain TypeScript object. It never
    depends on React. `app/composition` creates it and, in the frontend,
    provides it to the feature's presentation through a React context
    that the feature's `entry` unit defines.
-   The facade maps between the external model and the internal model in
    both directions. `Internal` works only with the internal model and
    never knows `PublicApi`. Small mappings are private facade methods;
    larger ones get a mapper class in `PublicApi`.
-   The facade constructor receives core abstractions and extension port
    implementations and passes them to `Internal/Assembly`, which builds
    the feature's internal objects. `Assembly` is the only domain unit
    besides `PublicApi` that may reference `DataAccess` and core data
    access modules. That keeps the rule "domain logic reaches data only
    through its ports" checkable.
-   Extension port signatures use only types defined in `Extensions`,
    because `app` and plugins cannot see `Model`. `Internal` maps them.

### Dependency wiring

Dependencies are wired by hand, without a DI library or container, in
both runtimes:

-   Each feature has one `final` assembly class (PHP) or factory function
    (TypeScript) in `Internal/Assembly/`. Only the facade creates and uses
    it. A feature whose wiring grows large may split it into several
    assembly classes in the same unit.
-   The assembly has one typed method per object it provides. Methods
    that return internal services are public to the facade; adapters for
    ports stay private. Shared objects are memoized, so a request builds
    only what it uses.
-   Every object receives its dependencies through its constructor. There
    is no static access, no global state, and no lookup by class name.
-   `App/Composition` wires core modules and facades the same way and
    creates facades lazily, through memoized methods or native lazy
    objects (PHP 8.4 and later).

```php
final class MembersAssembly
{
    private ?MemberService $memberService = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
    ) {}

    public function memberService(): MemberService
    {
        return $this->memberService ??= new MemberService(
            $this->memberRepository(),
            $this->clock,
        );
    }

    private function memberRepository(): MemberRepository
    {
        return new OrmMemberRepository($this->persistence);
    }
}
```

Autowiring containers resolve through reflection on every request and
are used through lookups by class name, the service locator that ARCH-06
forbids. Compiled containers avoid the runtime cost but add a large
dependency and a build step for graphs this small. Manual wiring is
checked completely by PHPStan and TypeScript: a missing dependency is a
type error, not a runtime failure. TypeScript DI libraries would also
require decorators and runtime metadata.

### Frontend presentation

A feature's presentation follows the model-view-viewmodel split:

-   **Views** render a state passed as props and report user actions
    through callbacks. They load nothing and know no facade. Each view
    defines the state type it renders. Storybook stories render views
    with any state and cannot trigger requests.
-   **View models** are hooks that call the facade, produce the view
    state, and handle user actions.
-   **Entry** screens connect a view model to a view. `app` mounts only
    entry screens.

ADR 002 chooses the libraries: view models load and cache data with
TanStack Query, routing uses TanStack Router, and there is no state
library.

### Dependency cycles

-   A test fails if the declared edges in the allow-list contain a cycle,
    including the implicit `PublicApi` → `Internal` edges of core
    modules.
-   The generated PHPat and ArchUnitTS rules keep the code within the
    declared edges. Together, this rules out cycles between modules and
    between the units of a module.
-   Cycles between classes or files inside one unit are not checked for
    now. They stay local, and some are legitimate, such as an aggregate
    and its parts. A custom PHPStan rule based on collectors can add this
    check later if needed.

## Rationale

A single machine-readable list makes the documentation and both test
suites agree by construction, and it makes cycle freedom a tested
property rather than a review result. Option 3 would have required a
separate configuration per runtime and, for PHP, a new and barely
maintained tool.

Moving the mapping into the facade and the internal model into its own
unit removes the cycles the first draft of the layout contained between
`PublicApi` and `Internal`, and between `Ports` and `Internal`. The
`Assembly` unit limits the places that name data access types to two,
instead of allowing them across the whole domain layer.

The plain facade object keeps the frontend domain layer free of React
and lets stories and tests replace a facade without intercepting HTTP.
The view split gives the frontend the state-driven previews known from
mobile development and enforces them through the allow-list.

## Consequences

### Positive Consequences

-   Every matrix rule has concrete paths, so the architecture tests can
    be written.
-   Adding an edge that closes a cycle fails CI immediately.
-   Views are previewable with any state and cannot make requests.

### Negative Consequences / Trade-offs

-   Each feature maps between internal and external models, even when
    both look alike.
-   The facade constructor names core data access types it only passes
    on. Static checks cannot tell passing on from calling, so that use is
    a review rule.
-   The frontend layering costs proportionally more than the backend's,
    because most business logic lives in PHP.
-   View models and views are related by state types, which a directory
    rule cannot restrict to types only.

### Neutral Consequences

-   `packages/` holds code outside both module graphs. The plugin
    contract packages ship with releases; the UI package is bundled into
    the frontend build.

## Implementation Notes

-   PHPat rules live in `backend/tests/Architecture/` and run with
    `composer analyse`. The test that checks the allow-list for cycles
    is a PHPUnit test in the same directory and runs once for both
    runtimes.
-   ArchUnitTS rules live in `frontend/tests/architecture/` and run as a
    separate Vitest project.
-   A script in `tools/architecture/` can later generate the summary
    tables from the JSON file; CI then checks that they are current.
-   Architecture test fixtures prove that a forbidden dependency fails
    and an allowed one passes.

## Security Considerations

The layout does not change trust boundaries. Restricting plugin
discovery and loading to two named modules, and the plugin contract to
`app`, keeps the points where external code enters the application few
and reviewable. Authorization stays in PHP (ADR 004).

## Open Questions

-   [x] Should PHP presentation designate entrypoint classes inside
    `Api/` and `Html/`, or are both directories entrypoints as a whole?
    One entry class directly in each directory; subdirectories are
    private.
-   [x] Which `app` unit adapts feature block renderers to the block
    extension port of the pages feature? None: only the pages feature
    and plugins provide blocks (ADR 023).
-   [x] Where do block definitions (attribute schema, validation, child
    rules) live? In the pages feature; plugins add theirs through its
    extension port (ADR 023).
-   [x] Do identity and permissions become a core module or a feature
    whose ports `app` fills? Both: a cross-cutting `Security` core module
    and an `Access` feature (ADR 027).
-   [x] How do PHP HTML views separate state from rendering, analogous to
    the frontend view split? `Html/ViewModels/` and `Html/Views/`
    (ADR 028).
-   [x] Which libraries does the frontend use for routing, data loading,
    and state? TanStack Router, TanStack Query in view models, and no
    state library (ADR 002).

## References

-   [dependencies.json](../dependencies.json)
-   [architecture-enforcement.md](../architecture-enforcement.md)
-   [PHPat rules](https://www.phpat.dev/documentation/rules/)
-   [PHPStan collectors](https://phpstan.org/developing-extensions/collectors)
-   [ArchUnitTS](https://github.com/LukasNiessen/ArchUnitTS)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Add the Scheduler core  Project stakeholders
                          module from ADR 033
  2026-12-20              Pass the Database       Project stakeholders
                          handle in assemblies
  2026-12-20              Add the Media entry     Project stakeholders
                          for file delivery
  2026-12-20              Add the Mail core       Project stakeholders
                          module from ADR 031;
                          let it use Rendering
  2026-12-20              Add the api/ spec       Project stakeholders
                          directory
  2026-12-20              Refer to the frontend   Project stakeholders
                          libraries in ADR 002
  2026-12-20              Place feature-to-       Project stakeholders
                          feature adapters in
                          App/Workflows
  2026-12-20              Split PHP HTML into     Project stakeholders
                          view models and views
  2026-12-20              Designate one entry     Project stakeholders
                          class per PHP delivery
                          path
  2026-12-20              Wire dependencies by    Project stakeholders
                          hand in assembly units
  2026-12-20              Add the Security core   Project stakeholders
                          module from ADR 027
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
