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
    │   ├── Api/              <Feature>ApiEntry and openapi.yaml at the root (ADR 029)
    │   ├── Content/          <Feature>ContentEntry at the root (ADR 041)
    │   ├── Dav/              <Content>Collection or <Content>Tree at the root (ADR 046, ADR 052)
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
├── design-system/            design system in layers (ADR 034)
│   └── {primitives,tokens,icons,atoms,molecules,organisms,templates,root}/
└── features/<feature>/
    ├── presentation/
    │   ├── entry/            screens mounted by app
    │   ├── view-models/
    │   ├── views/
    │   └── messages/         German catalogues, used only by views
    ├── domain/{public-api,internal/assembly,internal,ports,extensions,model}/
    └── data-access/

packages/                     outside both module graphs
├── plugin-api-php/           plugin contract, Kcms\PluginApi
└── plugin-api-ts/            plugin contract and host API, @kcms/plugin-api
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
-   `design-system:<layer>` names one layer of the design system. Each
    layer may use only the layers below it; feature views and
    `app/presentation` may use only its exported layers (ADR 034).
-   `package:<name>` means a whole package. Packages have no layers; code
    that needs layers lives in a source root as units, like the design
    system.

The tables below are generated from the JSON file by
`tools/architecture/bin/render-tables.php`; do not edit them by hand. An
architecture test fails when they no longer match the JSON file. Feature
units use only their own feature; `app` units use any feature. Core units
are not listed: their dependencies are the core module tables.

<!-- generated:dependency-tables:start -->

**PHP units** (root `backend/src`):

| Unit | Path | May use |
| --- | --- | --- |
| `feature:presentation.api-entry` | `Features/{feature}/Presentation/Api`, files directly in it | `feature:presentation.api`, `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.api` | `Features/{feature}/Presentation/Api` | `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.html-entry` | `Features/{feature}/Presentation/Html`, files directly in it | `feature:presentation.html-view-models`, `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.content-entry` | `Features/{feature}/Presentation/Content`, files directly in it | `feature:presentation.content`, `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.content` | `Features/{feature}/Presentation/Content` | `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.dav-entry` | `Features/{feature}/Presentation/Dav`, files directly in it | `feature:presentation.dav`, `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.dav` | `Features/{feature}/Presentation/Dav` | `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.html-view-models` | `Features/{feature}/Presentation/Html/ViewModels` | `feature:presentation.html-views`, `feature:domain.public-api`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.html-views` | `Features/{feature}/Presentation/Html/Views` | `core:Rendering`, `core:layer:foundation` |
| `feature:domain.public-api` | `Features/{feature}/Domain/PublicApi` | `feature:domain.assembly`, `feature:domain.internal`, `feature:domain.extensions`, `feature:domain.model`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:domain.assembly` | `Features/{feature}/Domain/Internal/Assembly` | `feature:domain.internal`, `feature:domain.ports`, `feature:domain.extensions`, `feature:domain.model`, `feature:data-access`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:domain.internal` | `Features/{feature}/Domain/Internal` | `feature:domain.ports`, `feature:domain.extensions`, `feature:domain.model`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:domain.ports` | `Features/{feature}/Domain/Ports` | `feature:domain.model`, `core:layer:foundation` |
| `feature:domain.extensions` | `Features/{feature}/Domain/Extensions` | `core:layer:foundation` |
| `feature:domain.model` | `Features/{feature}/Domain/Model` | `core:layer:foundation` |
| `feature:data-access` | `Features/{feature}/DataAccess` | `feature:domain.ports`, `feature:domain.model`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `app:composition` | `App/Composition` | `app:presentation`, `app:workflows`, `app:plugins`, `feature:domain.public-api`, `feature:domain.extensions`, `feature:presentation.api-entry`, `feature:presentation.html-entry`, `feature:presentation.content-entry`, `feature:presentation.dav-entry`, `core:layer:presentation`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation`, `package:plugin-api` |
| `app:presentation` | `App/Presentation` | `app:workflows`, `core:layer:presentation`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `app:workflows` | `App/Workflows` | `feature:domain.public-api`, `feature:domain.extensions`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `app:plugins` | `App/Plugins` | `feature:domain.public-api`, `feature:domain.extensions`, `core:PluginDiscovery`, `core:layer:cross-cutting`, `core:layer:foundation`, `package:plugin-api` |

**TypeScript units** (root `frontend/src`):

| Unit | Path | May use |
| --- | --- | --- |
| `feature:presentation.entry` | `features/{feature}/presentation/entry` | `feature:presentation.view-models`, `feature:presentation.views`, `feature:domain.public-api`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.view-models` | `features/{feature}/presentation/view-models` | `feature:presentation.views`, `feature:domain.public-api`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:presentation.views` | `features/{feature}/presentation/views` | `feature:presentation.messages`, `core:i18n`, `design-system:icons`, `design-system:atoms`, `design-system:molecules`, `design-system:organisms`, `design-system:templates` |
| `feature:presentation.messages` | `features/{feature}/presentation/messages` | `core:i18n` |
| `feature:domain.public-api` | `features/{feature}/domain/public-api` | `feature:domain.assembly`, `feature:domain.internal`, `feature:domain.extensions`, `feature:domain.model`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:domain.assembly` | `features/{feature}/domain/internal/assembly` | `feature:domain.internal`, `feature:domain.ports`, `feature:domain.extensions`, `feature:domain.model`, `feature:data-access`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:domain.internal` | `features/{feature}/domain/internal` | `feature:domain.ports`, `feature:domain.extensions`, `feature:domain.model`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `feature:domain.ports` | `features/{feature}/domain/ports` | `feature:domain.model`, `core:layer:foundation` |
| `feature:domain.extensions` | `features/{feature}/domain/extensions` | nothing |
| `feature:domain.model` | `features/{feature}/domain/model` | `core:layer:foundation` |
| `feature:data-access` | `features/{feature}/data-access` | `feature:domain.ports`, `feature:domain.model`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `app:composition` | `app/composition` | `app:presentation`, `app:workflows`, `app:plugins`, `feature:domain.public-api`, `feature:domain.extensions`, `feature:presentation.entry`, `core:layer:data-access`, `core:layer:cross-cutting`, `core:layer:foundation`, `package:plugin-api` |
| `app:presentation` | `app/presentation` | `app:workflows`, `feature:presentation.entry`, `core:layer:cross-cutting`, `core:layer:foundation`, `core:i18n`, `design-system:icons`, `design-system:atoms`, `design-system:molecules`, `design-system:organisms`, `design-system:templates`, `design-system:root` |
| `app:workflows` | `app/workflows` | `feature:domain.public-api`, `feature:domain.extensions`, `core:layer:cross-cutting`, `core:layer:foundation` |
| `app:plugins` | `app/plugins` | `feature:domain.public-api`, `feature:domain.extensions`, `core:plugin-loader`, `core:layer:cross-cutting`, `core:layer:foundation`, `package:plugin-api` |
| `design-system:primitives` | `design-system/primitives` | nothing |
| `design-system:tokens` | `design-system/tokens` | `design-system:primitives` |
| `design-system:icons` | `design-system/icons` | nothing |
| `design-system:atoms` | `design-system/atoms` | `design-system:tokens`, `design-system:icons` |
| `design-system:molecules` | `design-system/molecules` | `design-system:atoms`, `design-system:tokens`, `design-system:icons` |
| `design-system:organisms` | `design-system/organisms` | `design-system:molecules`, `design-system:atoms`, `design-system:tokens`, `design-system:icons` |
| `design-system:templates` | `design-system/templates` | `design-system:organisms`, `design-system:molecules`, `design-system:atoms`, `design-system:tokens` |
| `design-system:root` | `design-system/root` | `design-system:tokens` |

**PHP core modules:**

| Module | Layer | Restricted | Uses |
| --- | --- | --- | --- |
| `Clock` | cross-cutting | | `Result` |
| `Logging` | cross-cutting | | `Clock`, `Configuration`, `Result` |
| `Security` | cross-cutting | | `Logging`, `Result` |
| `Performance` | cross-cutting | | `Clock`, `Result` |
| `Configuration` | data-access | | `Result` |
| `Database` | data-access | | `Configuration`, `Logging`, `Clock`, `Performance`, `Result` |
| `Network` | data-access | | `Configuration`, `Logging`, `Clock`, `Result` |
| `Storage` | data-access | | `Configuration`, `Logging`, `Clock`, `Result` |
| `Images` | data-access | | `Result` |
| `Mail` | data-access | | `Configuration`, `Logging`, `Clock`, `Database`, `Rendering`, `Result` |
| `Scheduler` | data-access | | `Configuration`, `Logging`, `Clock`, `Database`, `Result` |
| `PluginDiscovery` | data-access | yes | `Configuration`, `Storage`, `Logging`, `Result`, `package:plugin-api` |
| `Http` | presentation | | `Configuration`, `Logging`, `Clock`, `Security`, `Performance`, `Result` |
| `Rendering` | presentation | | `Logging`, `Result` |
| `Dav` | presentation | | `Http`, `Result` |
| `Result` | foundation | | nothing |
| `TextMatching` | foundation | | nothing |

**TypeScript core modules:**

| Module | Layer | Restricted | Uses |
| --- | --- | --- | --- |
| `clock` | cross-cutting | | nothing |
| `i18n` | cross-cutting | yes | nothing |
| `logging` | cross-cutting | | `clock` |
| `query` | cross-cutting | | `result` |
| `search-query` | cross-cutting | | nothing |
| `theme` | cross-cutting | | nothing |
| `network` | data-access | | `logging`, `result` |
| `storage` | data-access | | `logging` |
| `plugin-loader` | data-access | yes | `network`, `logging`, `package:plugin-api` |
| `result` | foundation | | nothing |

<!-- generated:dependency-tables:end -->

`App/Workflows` also holds adapters that implement one feature's
extension port with another feature's facade, such as event data for the
website feature's calendar block.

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
│   ├── openapi.yaml          the feature's API spec (ADR 029)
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
-   A content entry implements `ContentEntry` of core `Http`. It owns
    one prefix below `/content/` and delivers that content, such as
    files, through the feature's facade (ADR 041).
-   A Dav entry implements `DavCollection` of core `Dav`. It provides
    the items of one collection below `/dav/`, such as the contacts of
    Members or the calendar of Events, through the feature's facade (ADR 046). `App/Composition`
    passes the collections to `DavServer` of core `Dav`, which answers
    the apps. An entry that offers directories and files, such as the
    Dateiablage, implements `DavTree` instead and is passed to
    `DavTreeServer` (ADR 052).
-   Only the website feature routes public URLs (ADR 021) and renders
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

The starting core modules are listed in the generated core module tables
under [Dependency allow-list](#dependency-allow-list). A TypeScript module
has the role of the PHP module with the same name; `plugin-loader` is the
TypeScript counterpart of `PluginDiscovery`. Some modules come from other
ADRs:

-   `Security`: identities and permission checks (ADR 027).
-   `Database`: provides the entity manager (ADR 006).
-   `Scheduler`: scheduled work (ADR 033).
-   `Dav`: the WebDAV protocol below `/dav/` (ADR 046, ADR 052).
-   `Images`: decoding, scaling, and re-encoding uploaded images
    (ADR 048).
-   `Mail`: outgoing mail (ADR 031).
-   `Rendering`: server-side HTML rendering (ADR 028).
-   `Logging`: the log, written through a sink port that `Database`
    implements; `logging` in TypeScript has a sink port that `network`
    implements (ADR 035).
-   `Result`: the `Failure` marker and the `Unrecoverable` error
    (ADR 037); `result` in TypeScript holds the result of a request
    (ADR 051).
-   `query`, only in TypeScript: loading, caching, and changing server
    data for the view models, as the adapter of TanStack Query
    (ADR 037).

Cross-cutting modules may be used by every layer. Foundation modules,
such as `Result` in PHP, hold the types that every unit and every core
module may use, including `Model`, `Ports`, `Extensions`, and views: each
unit lists `core:layer:foundation`, and each core module uses them.
In TypeScript, views and extensions do not list the layer: views get only
state that is ready to show.
Further core modules, for example migrations, signatures, archives, or
scheduling, are added to the allow-list when they are introduced. Package management and updates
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
-   **Messages** hold the feature's translatable texts, German only for
    now, as catalogues for the core `i18n` module. Only views use them:
    view models and their state carry no user-facing text, so texts are
    chosen where they are presented. The `i18n` core module is restricted, so
    only units that name it, the views, their messages, and
    `app/presentation`, can use it.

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
-   In PHP, cycles between classes inside one unit are not checked for
    now. They stay local, and some are legitimate, such as an aggregate
    and its parts. A custom PHPStan rule based on collectors can add this
    check later if needed.
-   In TypeScript, import cycles between files are forbidden inside a
    unit too. ES modules in a cycle are initialized in an order that
    depends on which file is loaded first, so a value can still be
    undefined when another file in the cycle uses it.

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

-   The PHP architecture rules live in `backend/tests/Architecture/Rules/`,
    their shared infrastructure in `tools/architecture/src/`. PHPat tests
    and custom PHPStan rules run with `composer analyse`, PHPUnit rules
    with `composer test`. The PHPUnit rule that checks the allow-list for
    cycles runs once for both runtimes.
-   The TypeScript architecture rules live in
    `frontend/tests/architecture/rules/`, their shared infrastructure in
    `frontend/tests/architecture/infrastructure/`, and run as a separate
    Vitest project with `npm run test:architecture`. They read the
    dependency graph with ArchUnitTS.
-   `tools/architecture/bin/render-tables.php` generates the dependency
    tables of this ADR from the JSON file. The architecture test
    `DependencyTablesMatchAllowList` fails when they are not current.
-   Architecture fixtures in both runtimes prove that every rule reports
    its forbidden cases and accepts its allowed ones. The
    [enforcement matrix](../architecture-enforcement.md#adding-a-rule)
    describes how to add a rule.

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
    extension port of the website feature? None: only the website feature
    and plugins provide blocks (ADR 023).
-   [x] Where do block definitions (attribute schema, validation, child
    rules) live? In the website feature; plugins add theirs through its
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
  2026-12-31              Add trees of files to   Project stakeholders
                          the Dav entries (ADR
                          052)
  2026-12-30              Name the calendar as a  Project stakeholders
                          Dav entry (ADR 046)
  2026-12-30              Add the Dav core module Project stakeholders
                          (ADR 046)
  2026-12-29              Call the pages feature  Project stakeholders
                          Website (ADR 023)
  2026-12-29              Add the Images core     Project stakeholders
                          module (ADR 048)
  2026-12-29              Add the TypeScript      Project stakeholders
                          theme core module (ADR
                          034)
  2026-12-29              Add the TypeScript      Project stakeholders
                          query core module (ADR
                          037)
  2026-12-29              Add the TypeScript      Project stakeholders
                          result core module in a
                          foundation layer (ADR
                          051)
  2026-12-24              Add the Dav entry for   Project stakeholders
                          contacts sync (ADR 046)
  2026-12-23              Add the Performance     Project stakeholders
                          core module (ADR 045)
  2026-12-23              Add the search-query    Project stakeholders
                          core module (ADR 042)
  2026-12-22              Rename the Media entry  Project stakeholders
                          to Content for the
                          /content/ entry (ADR
                          041)
  2026-12-21              Add the Result core     Project stakeholders
                          module in a foundation
                          layer (ADR 037)
  2026-12-21              Move the API spec into  Project stakeholders
                          the feature Api
                          directories (ADR 029)
  2026-12-21              Move the design system  Project stakeholders
                          into frontend/src as
                          design-system units;
                          drop package layers
  2026-12-20              Write logs through sink Project stakeholders
                          ports (ADR 035)
  2026-12-20              Restrict the i18n core  Project stakeholders
                          module to presentation
  2026-12-20              Add feature messages    Project stakeholders
                          for views; add the
                          i18n core module
  2026-12-20              Split @kcms/ui into     Project stakeholders
                          atomic design layers
  2026-12-20              Allow layers in         Project stakeholders
                          TypeScript packages
  2026-12-20              Describe the            Project stakeholders
                          implemented
                          architecture rules
  2026-12-20              Forbid file cycles      Project stakeholders
                          inside TypeScript units
  2026-12-20              Generate the dependency Project stakeholders
                          tables from
                          dependencies.json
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
