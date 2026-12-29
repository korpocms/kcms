# ADR 028: Server-Side Rendering

-   **Number:** 028
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [026_source_layout.md](./026_source_layout.md)

## Context

PHP renders all public pages (ADR 021). A page consists of the page
chrome and blocks. The website feature owns all first-party blocks;
plugins can add more (ADR 023). Block output must use
context-aware escaping; a missing escape on a public page is a cross-site
scripting vulnerability.

Several questions follow:

-   How is the data a block needs kept apart from its markup, so that
    markup can be previewed and tested with fixed states, as the frontend
    does with its views (ADR 026)?
-   How do block renderers of plugins reach the website feature's
    presentation, which `app` code outside `Composition` cannot see?
-   Which template technology renders the markup?

## Decision Drivers

-   Automatic, context-aware escaping in every output context: element
    content, attributes, URLs, JavaScript, and CSS.
-   As much static checking as possible at PHPStan level 10.
-   Markup renderable from a state object alone, without database or
    request.
-   Runs on shared hosting: no extra process, only a writable cache
    directory (ADR 005).
-   A replaceable engine: features must not depend on it directly.
-   A license compatible with AGPL-3.0.

## Considered Options

### Option 1: Plain PHP templates

Templates are PHP files that echo escaped values.

**Advantages:**

-   No dependency; PHPStan can analyze templates that declare their state.

**Disadvantages:**

-   Escaping is manual. Each forgotten call is a vulnerability, and the
    right escaping function depends on the context.

### Option 2: Twig

**Advantages:**

-   Widely used, mature, and escapes HTML automatically.

**Disadvantages:**

-   Other contexts such as attributes or JavaScript need an explicitly
    chosen escaping strategy.
-   Templates are invisible to PHPStan.

### Option 3: Latte

**Advantages:**

-   Context-sensitive escaping: Latte detects the output context and
    escapes accordingly.
-   Templates declare their parameter class with `{templateType}`, which
    matches a state class.
-   Compiles to PHP; a compile check can run in CI.
-   Actively maintained, supports PHP 8.2 to 8.6, licensed BSD-3-Clause
    or GPL.

**Disadvantages:**

-   Smaller community than Twig.
-   Latte does not check the declared types itself. PHPStan analysis of
    templates needs a third-party extension built around Nette.

### Option 4: Typed PHP view classes

Markup is built in PHP code with escaping by default.

**Advantages:**

-   Fully checked by PHPStan; no dependency.

**Disadvantages:**

-   Verbose and hard to read for larger markup.

## Decision

Adopt option 3, Latte, behind the core `Rendering` module.

### View models and views

The `Html` directory of a feature follows the same split as the frontend
(ADR 026):

```text
Features/Website/Presentation/Html/
├── WebsiteHtmlEntry.php         public page route, block renderers
├── ViewModels/
│   └── EventCalendarBlock.php   attributes + facade → EventCalendarState
└── Views/
    ├── EventCalendarState.php   readonly state class
    └── event-calendar.latte     renders only the state
```

-   **Views** are a readonly state class with plain values and a Latte
    template. A template receives exactly one state object, declared with
    `{templateType}`, and nothing else. Views may use only core
    `Rendering`.
-   **View models** are the block renderers. They call the facade, map
    the external model to a state, and render the state's template
    through core `Rendering`.
-   Every view can be rendered from a sample state without database or
    request. A development-only preview page and snapshot tests use this.

### Core `Rendering`

`Rendering` is a PHP core module in the presentation layer. It provides:

-   **Template rendering:** render a template with its state object into
    HTML, or into plain text for mail (ADR 031). Only `Rendering` uses
    Latte; features and other core modules never reference Latte
    classes. Core `Mail` renders mail templates through `Rendering`.
-   **A block renderer interface:** a block type identifier and a method
    that renders validated attributes in a render context into HTML.

The website feature renders its own blocks directly. The interface exists
for plugin blocks: `App/Plugins` adapts plugin renderers from the plugin
contract to it, and `App/Composition` passes them to the website feature's
HTML entry. Block definitions belong to the website feature's domain
(ADR 023).

### Plugin templates

-   The plugin context (ADR 011) provides a template renderer that takes
    a template path and a state object and returns the contract's HTML
    type. `App/Plugins` adapts it to `Rendering`; plugins never reference
    Latte classes.
-   The plugin block renderer contract returns only that HTML type.
    Plugins create it only through the template renderer or from
    rendered child blocks, never from strings they build themselves, so
    escaping by Latte is the only path to public output.
-   Plugin templates follow the same rules as first-party views: a
    readonly state class with `{templateType}` and the configuration
    below.
-   Template paths are relative to the plugin's code directory.
    `Rendering` rejects paths that leave it.
-   Plugin templates compile into the same `cache/<generation>/`
    directory and are warmed with the first-party templates (ADR 019).
-   Plugins never bundle Latte. PHP can load only one version of a class
    per request, so a second copy would collide with the one in core.
-   Latte's template syntax, and the filters and functions core
    registers, are part of the plugin contract. A new Latte major
    version that changes them is a breaking change of the contract
    (ADR 011).
-   The plugin contract's test kit provides the render tests of the
    checks below for plugin views.
-   Mail from plugins is out of scope for now (ADR 031).

### Latte configuration

-   Strict parsing and strict types are enabled.
-   Raw PHP in templates (`RawPhpExtension`) is not enabled.
-   Values that are already HTML, such as rendered child blocks, are
    passed as Latte's HTML string type, so templates never need
    `|noescape`.
-   Automatic recompilation is enabled in development and disabled in
    production.

### Compile cache

-   Latte compiles templates into PHP files in a cache directory. The
    cache is disposable: it lives in `cache/<generation>/` of the data
    directory, not in persistent storage (ADR 019), and may be deleted
    at any time. A new code generation gets a new cache directory, so
    compiled templates of older code are never used even though
    auto-refresh is off.
-   After an install or update, the cache is warmed in-process, not
    through requests to the instance (ADR 024).

### Checks

-   A CI test compiles every template and fails on any compile error.
-   State classes and view models are regular PHP code and are checked at
    PHPStan level 10.
-   Every view has render tests with sample states that cover its
    branches: empty lists, and optional values both present and absent.
    The test setup turns PHP warnings into errors, so an undefined
    variable or a property access on the wrong type fails the test.
    Mail templates (ADR 031) are tested the same way.
-   Expressions inside templates are not statically checked. PHPStan
    extensions for Latte are not used; see the open questions for the
    proof.
-   A typo in a branch that no sample state reaches stays undetected.
    If that turns out to matter, a project check can parse each template
    with Latte's parser and compare the variables used with the
    properties of its `{templateType}` class, without rendering.

## Rationale

Escaping is the deciding criterion. Latte detects the output context
itself, so a missing or wrong escaping strategy cannot occur in normal
templates. Twig escapes HTML by default but needs explicit strategies for
other contexts; plain PHP templates rely entirely on discipline.

The state class carries the typing: view models and states are checked
by PHPStan, and `{templateType}` binds a template to its state. The
remaining gap, expressions inside templates, is smaller than the escaping
risk of the alternatives and can be closed later.

Placing the block renderer interface in core `Rendering` gives `app` a
type it may pass to the website feature's HTML entry: a block renderer is a
technical contract, not business behavior.

## Consequences

### Positive Consequences

-   Output is escaped by context without template authors choosing a
    strategy.
-   Markup is previewable and testable with fixed states.
-   Plugin block renderers reach the website feature through one
    technical interface.
-   Latte can be replaced by changing only core `Rendering` and the
    templates.

### Negative Consequences / Trade-offs

-   A new runtime dependency ships with every release.
-   A typo in a template expression is found by tests or at runtime, not
    by PHPStan.
-   The installation needs a writable cache directory.

### Neutral Consequences

-   Templates use Latte syntax, which contributors need to learn.

## Implementation Notes

-   Core `Rendering` exists for text templates, which mail uses
    (ADR 031): `TextRenderer` renders a template inside a configured
    template root with Latte's text content type, passes the public
    properties of the state object as variables, and returns failures
    as its own `RenderFailure` cases after logging the engine's
    explanation (ADR 037). Template paths are fixed by the code, so a
    path outside the template root is a bug. `latte/latte` is a
    backend Composer dependency. The block renderer interface follows
    with plugin blocks.
-   `HtmlRenderer` does the same with Latte's HTML content type and
    returns `Html`, or its own `RenderHtmlFailure`. Templates print an
    `Html` value as it is; only core `Rendering` creates one.
-   `MarkdownRenderer` turns formatted text into `Html` with
    `league/commonmark`. It supports paragraphs, line breaks, headings,
    bold, italic, links, lists, and quotes. Raw HTML, images, and code
    stay plain text, and unsafe link addresses are removed. Headings are
    rendered two levels lower, below those of the page and the block.
-   Until the cache is separated per code generation, both renderers
    keep automatic recompilation on, so compiled templates of an older
    release are never used.
-   Template files live next to their state class in `Views/`.
-   Block render failures are caught at the block boundary as ADR 023
    requires; `Rendering` logs them through `Logging`.

## Security Considerations

-   Context-sensitive escaping is the main protection against cross-site
    scripting in public output. `|noescape` is not used in templates;
    trusted HTML enters only as Latte's HTML string type, created in
    view models or `Rendering`.
-   Raw PHP in templates stays disabled.
-   Plugin templates are trusted code under the plugin trust model
    (ADR 009); Latte's sandbox is not used. If administrators ever edit
    templates, the sandbox must be reconsidered.
-   The compile cache contains executable PHP. It must not be writable
    through uploads and must not be reachable from the web.

## Open Questions

-   [x] Can a PHPStan extension for Latte, such as
    `efabrica/phpstan-latte`, check template expressions in our setup
    without Nette? No. A proof on PHP 8.5 at PHPStan level 10 showed
    that version 0.20.0 supports only Latte 3.0, not 3.1, and pulls in
    the Nette PHPStan extension. Templates rendered directly through
    `Latte\Engine` are reported as not analysed, and its annotations
    are ignored outside Nette presenters and controls. Only an
    experimental custom resolver built on its internals would remain.
    Render tests with warnings as errors caught the same mistakes in
    the proof.
-   [x] Where exactly is the writable cache directory on hosts, and how
    is it protected from web access? In `cache/<generation>/` of the
    data directory, which lies behind a verified deny rule (ADR 019,
    ADR 025).
-   [x] How do plugins ship templates and register them with
    `Rendering`? Templates ship in the plugin's code next to their state
    classes and are rendered through a template renderer in the plugin
    context; plugins cannot return HTML they build themselves.

## References

-   [Latte type system](https://latte.nette.org/en/type-system)
-   [Latte in PHP: cache, linter, strict mode](https://latte.nette.org/en/develop)
-   [latte/latte on Packagist](https://packagist.org/packages/latte/latte)
-   [efabrica/phpstan-latte](https://packagist.org/packages/efabrica/phpstan-latte)
-   021_public_page_rendering_and_seo.md
-   023_block_type_and_plugin_extension_contract.md
-   026_source_layout.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Call the pages feature  Project stakeholders
                          Website (ADR 023)
  2026-12-29              Add HTML and Markdown   Project stakeholders
                          rendering for public
                          pages
  2026-12-22              Implement core          Project stakeholders
                          Rendering for text
                          templates used by mail

  2026-12-20              Refer to the single     Project stakeholders
                          installation layout

  2026-12-20              Render plugin templates Project stakeholders
                          through the plugin
                          context
  2026-12-20              Place the cache per     Project stakeholders
                          code generation
  2026-12-20              Check templates through Project stakeholders
                          render tests
  2026-12-20              Render plain text mail  Project stakeholders
                          templates for Mail
  2026-12-20              Limit the block         Project stakeholders
                          renderer interface to
                          plugin blocks
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
