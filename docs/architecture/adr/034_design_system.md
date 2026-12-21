# ADR 034: Design System

-   **Number:** 034
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [026_source_layout.md](./026_source_layout.md)

## Context

ADR 026 places the design system in `frontend/src/design-system/`, next
to `app`, `core`, and `features`, and lets only feature views and
`app/presentation` use it. ADR 002 left open
which accessible UI building blocks it uses. Before the first feature
screen is built, the design system needs a structure, a styling
approach, themes, and rules that keep it consistent.

-   Plugins build their screens with the design system as well, which
    they import as `@kcms/ui`, so its public API is a contract (ADR 012).
-   The app is German only for now, but must allow translations later.
-   Light and dark themes are needed now; a configurable primary colour
    is expected soon. Until then the primary colour is a cool, deep
    purple.
-   Screens must be previewable from fixed states in Storybook (ADR 026)
    and checked by screenshots.
-   The public pages rendered by PHP (ADR 021) need CSS too; sharing the
    design values with them is useful, but out of scope for now.

The structure follows the atomic design system of the
[woof demo app](https://github.com/perrystreetsoftware/woof-demo), a
Jetpack Compose project, adapted to React.

## Decision Drivers

-   Every visual value has one source, so themes and a later colour
    configuration change it in one place.
-   Accessibility (WCAG 2.2 AA) is built in and checked automatically
    wherever possible.
-   Components are hard to misuse: variations are named, not free-form.
-   No runtime cost or server requirement beyond static files (ADR 005).
-   A stable public API for plugins.
-   Libraries that are maintained and do not dictate the folder layout.

## Considered Options

### Styling

#### Option 1: vanilla-extract

Styles are TypeScript files (`*.css.ts`) compiled to static CSS at
build time. Tokens are a typed theme contract compiled to CSS variables.

**Advantages:**

-   Tokens are typed; a missing or misspelled token is a type error.
-   Variants are typed maps from role to style.
-   Static CSS without runtime cost; the CSS variables can later be
    reused by the PHP pages.

**Disadvantages:**

-   A build plugin for Vite, Storybook, and Vitest.
-   Styles live in separate `*.css.ts` files.

#### Option 2: CSS Modules with Stylelint

Plain CSS files per component, with Stylelint rules that forbid literal
values.

**Advantages:**

-   No extra build plugin; plain CSS.

**Disadvantages:**

-   Tokens and class names are untyped strings; a lint rule must catch
    literal values.
-   Variants are mapped to class names by hand.

#### Option 3: Tailwind CSS

Utility classes in markup, configured with the design values.

**Advantages:**

-   Widely known; fast to write.

**Disadvantages:**

-   Utility classes in components invite one-off styling, which the
    roles are meant to prevent.
-   Tokens are configuration, not a typed contract.

### Accessible building blocks

#### Option 1: React Aria Components

Unstyled, accessible components and hooks from Adobe, with
internationalised behaviour such as date and number input.

**Advantages:**

-   Complete set of widgets, including tables, date pickers, and
    combo boxes.
-   Thorough accessibility and keyboard behaviour; German locale support
    built in.
-   Unstyled, so all visual values stay in our tokens.

**Disadvantages:**

-   Large API surface; its types must not leak into our props.

#### Option 2: UI SDK

[UI SDK](https://ui-sdk.dev/) from Vercel Labs.

**Advantages:**

-   Modern API.

**Disadvantages:**

-   In beta.
-   No table component.
-   English defaults that must be overridden for German.

#### Option 3: Radix Primitives

Unstyled, accessible primitives.

**Advantages:**

-   Popular and well documented.

**Disadvantages:**

-   No date picker, number field, or table; less locale-aware behaviour.

### Message catalogues

#### Option 1: Own typed catalogue

A typed object of German messages per feature, read through the core
`i18n` module.

**Advantages:**

-   No dependency; missing messages are type errors.
-   Enough for one language; a library can be added behind the core
    module later.

**Disadvantages:**

-   Plural and formatting rules must be added when needed.

#### Option 2: Lingui

**Advantages:**

-   Message extraction and ICU formatting.

**Disadvantages:**

-   A compiler step and macros for a single language.

#### Option 3: react-intl

**Advantages:**

-   ICU formatting, widely used.

**Disadvantages:**

-   Runtime size and untyped message IDs for a single language.

## Decision

### Layers

The design system is an atomic design system in
`frontend/src/design-system/`, with one directory per layer. A layer uses only the layers below it, as listed in
`dependencies.json` (ARCH-15):

-   **`primitives/`:** raw values: colour ramps, spacing, sizes, radii,
    motion, and typography. The only place with literal values.
    Internal.
-   **`tokens/`:** what each value means, per theme: a vanilla-extract
    theme contract compiled to CSS variables, the theme values, the
    themes, the global reset, and the contrast pairs. Internal.
-   **`icons/`:** the glyphs, as data: `IconGlyph` and the set in
    `glyphs.ts`. The drawings come from the `lucide` package (ISC
    licence), which stays hidden behind them; `AtomIcon` draws a glyph.
-   **`atoms/`:** the smallest components, named `Atom*`, such as
    `AtomText`.
-   **`molecules/`:** components composed of atoms, named `Mol*`.
-   **`organisms/`:** larger sections, named `Org*`.
-   **`templates/`:** page layouts, named `Template*`.
-   **`root/`:** `KcmsUiRoot`, which sets theme and locale, and the
    only font import.

Files are kebab-case, components PascalCase.

### Components

-   Components never accept `className` or `style`. A visual variation
    is a role: a string-literal union in a `roles/` folder next to the
    component, such as `TextFontRole`. The status a component shows is a
    type in its `state/` folder.
-   A prop that takes a role is named after the aspect it varies, such
    as `font` or `size`. The overall style of a component, such as the
    emphasis of a button, is the prop `appearance`, never `role`: `role`
    is the ARIA attribute, and Biome's `useValidAriaRole` reads it so.
-   Every visual value comes from tokens; components never use
    primitives or literal values.
-   Atoms wrap the visual parts of React Aria Components. React Aria
    types never appear in our props.
-   Every UI library, such as a date picker or a component kit like
    Radix, is used only inside the design system and only by atoms; its
    types never appear in our props. The rest of the app uses only the
    libraries ADR 002 approves (ARCH-24).
-   From molecules up, only these React Aria containers may be used,
    because they connect several atoms: `TextField`, `NumberField`,
    `SearchField`, `Select`, `ComboBox`, `DatePicker`,
    `DateRangePicker`, `CheckboxGroup`, `RadioGroup`, `DialogTrigger`,
    `MenuTrigger`, `TooltipTrigger`, and `Form`.

### Public API

-   The app imports components by relative path to their file, such as
    `../../design-system/atoms/text/atom-text.tsx`; there are no barrel
    files or re-exports. Import paths carry the file extension.
-   Only the exported layers (`icons`, `atoms`, `molecules`,
    `organisms`, `templates`, `root`) may be used outside the design
    system, as `dependencies.json` allows (ARCH-15). `primitives` and
    `tokens` are internal; style files are not imported from outside
    either (ARCH-24).
-   Plugins import the same files as `@kcms/ui/<layer>/…`, so the
    exports of icons, atoms, molecules, and organisms are a contract.
    Plugins share the host's single runtime instance through an import
    map (ADR 012).
-   The design system is part of the app, not a separate npm package.
    It can move into a package of its own once plugins are built
    outside this repository.

### Styling and themes

-   Styling uses vanilla-extract.
-   There are a light and a dark theme. The app follows the operating
    system (`prefers-color-scheme`) and has no switch for now.
    `KcmsUiRoot` takes `colorScheme: "system" | "light" | "dark"`.
-   The primary colour is a cool, deep purple: purple 700 in the light
    theme, purple 300 with purple 950 on it in the dark theme.
-   The font is Inter, self-hosted with `@fontsource-variable/inter`.
    It is exchangeable: the font family is a token backed by one
    primitive font stack, and only `root/fonts.ts` imports the font.
-   Overlays render inside the `KcmsUiRoot` element, so they keep the
    theme.

### Messages

-   UI text lives in the message catalogues of a feature's
    `presentation/messages` unit, or of `app/presentation/messages`,
    and is German for now.
-   The core `i18n` module declares a catalogue with `defineCatalog`,
    typed for every `Locale`, so a missing translation is a type error.
    Views read it with `useMessages`, format dates and numbers with
    `useFormat`, and get the locale with `useLocale`, which `App` passes
    to `KcmsUiRoot`.
-   Only views and `app/presentation` use messages. View models and
    state carry codes and raw values, never UI text; text is chosen
    where it is presented.
-   Views branch on state only with an exhaustive `switch`, so a new
    state case is a type error in every view that shows it.

### Previews and tests

-   Every component has stories in Storybook. Every story is rendered
    twice, side by side: light | dark. Views, templates, and pages show
    the two themes stacked instead, each at the full width, so each is
    laid out at the width it is captured at.
-   Screenshots: one image per story with both themes side by side.
    Views, templates, and pages are captured at 390 and 1280 pixels wide
    instead, one image per width and theme.
    Screenshots are rendered in the Playwright Docker image, so they are
    the same locally and in CI.
-   Storybook runs axe on every story in both themes and fails on any
    violation.

### Rules

The rules of this ADR are rows ARCH-22 to ARCH-27 of the
[architecture enforcement matrix](../architecture-enforcement.md), each
added with the change that implements it. ARCH-27 requires WCAG 2.2 AA
wherever it can be checked automatically: the token contrast pairs, axe
in Storybook, and axe with the WCAG 2.x A and AA tags on the pages of
the end-to-end tests, in the light and the dark colour scheme. Criteria
that cannot be checked automatically are a review rule.

ARCH-22 keeps the design system layered, named by layer, and
feature-agnostic. Its TypeScript architecture rules are:

-   `AtomicComponentsUseLayerPrefix`: components of atoms, molecules,
    organisms, and templates are named `Atom*`, `Mol*`, `Org*`, and
    `Template*`.
-   `AtomsDoNotComposeOtherAtoms`: atoms render no other component of
    the design system.
-   `MoleculesCombineAtLeastTwoAtoms`: every molecule renders at least
    two atoms.
-   `RolesLiveInRolesFolder` and `StatesLiveInStateFolder`: `*Role` and
    `*State` types live in the `roles/` and `state/` folders of their
    component, and those folders hold nothing else.
-   `RolesCarryNoFeatureData`: roles are unions of string literals.
-   `DesignSystemIsFeatureAgnostic`: no path, export, prop, or role
    value names a feature of either runtime.
-   `ComponentsDoNotAcceptClassNameOrStyle`: props have no styling
    props, index signatures, or DOM attribute types.
-   `DesignSystemHidesItsLibraries`: React Aria imports follow the
    container list above, vanilla-extract is imported only in
    `*.css.ts` files, and props use no type of either library.

ARCH-24 makes views and `app/presentation` compose only the design
system, ARCH-25 takes their text from message catalogues, and ARCH-26
gives every component stories. Their TypeScript architecture rules check
the components of feature views and `app/presentation`, without stories
and messages:

-   `ViewsUseDesignSystemComponents` (ARCH-24): no intrinsic elements,
    no `className` or `style`, and no imports of style sheets,
    vanilla-extract, React Aria, or the unexported layers of
    `@kcms/ui`.
-   `ScreensUseTemplates` (ARCH-24): the views that entry screens render,
    and the `*Page` components of `app/presentation`, return a
    `Template*` element in every return statement.
-   `ViewsBranchOnlyWithExhaustiveSwitch` (ARCH-24): no `if`, `?:`, or
    logical operators, no `default` clause in a `switch`, and a declared
    return type on every component.
-   `PresentationTextComesFromMessages` (ARCH-25): no JSX text with
    letters, and no string literal where a prop expects a `string`;
    literals of role and state unions stay allowed.
-   `EveryComponentHasStories` (ARCH-26): every component of the atomic
    layers, every view, and every page has a sibling stories file that
    uses every value of its role and state props.

### Out of scope

-   A configurable primary colour.
-   A theme switch in the app.
-   Sharing the CSS variables with the public PHP pages. They may reuse
    them later.
-   Form handling: view models own the form state, without a library
    (ADR 002).

## Rationale

vanilla-extract makes tokens and roles typed, so most misuse is a type
error rather than a lint finding, and it produces static CSS variables
that the PHP pages can reuse. React Aria Components cover every widget
the product needs, including tables and date pickers, with German locale
behaviour; UI SDK is still in beta and lacks a table. An own catalogue
is enough for one language and keeps the message API under our control.

The layers and roles follow the woof demo: a fixed direction from raw
values to templates, and named variations instead of free styling, keep
screens consistent and let a theme or colour change touch one layer.
Rendering every story in both themes makes the dark theme as visible as
the light one, for people and for axe.

## Consequences

### Positive Consequences

-   One place per visual value; themes and a later colour configuration
    change only tokens.
-   Contrast and axe checks fail CI before inaccessible UI ships.
-   Plugins get the same components and theme as the host.

### Negative Consequences / Trade-offs

-   A vanilla-extract build plugin in Vite, Storybook, and Vitest.
-   Every new variation needs a role; one-off styling is not possible.
-   Import paths carry file extensions.

### Neutral Consequences

-   The design system is type-checked by `npm run build` and linted by
    `npm run check` from `frontend/`, together with the rest of the app;
    the Biome configuration lives at the repository root.

## Implementation Notes

-   Theme values in `tokens/light.ts` and `tokens/dark.ts` are plain
    objects without vanilla-extract, so tests in Node can import them.
-   `tokens/contrast.ts` lists every colour pair drawn on top of each
    other with its minimum ratio: 4.5:1 for text, 3:1 for outlines,
    focus indicators, and other non-text items. Add a pair whenever a
    component draws a colour on a background not listed yet.
-   Screenshots use the visual regression of Vitest browser mode
    (`toMatchScreenshot`). The story parameter
    `screenshot: { widths: "natural" | [390, 1280] }` chooses the
    widths; the preview defaults it to `"natural"`. With a list of
    widths, the preview stacks the two themes and each is captured on
    its own: a page is at least as tall as the viewport, and the browser
    paints nothing of the story frame below it. A Vitest setup file,
    `frontend/.storybook/vitest.setup.ts`, takes them after each story
    and is loaded only with `VISUAL=1`, so `storybook dev` and
    `storybook build` never bundle Vitest's browser API. The Storybook
    Vitest plugin stores the story on the test context, so the setup
    file reads its parameters from there.
-   Baselines live in `frontend/tests/screenshots/`, under the
    repository path of the stories file, so no image is inside a package
    or its exports. Any changed pixel fails; `npm run test:visual` runs
    them in the `visual` service of `compose.e2e.yaml`.
-   `KcmsUiRoot` uses `UNSAFE_PortalProvider` from `react-aria`, which
    `react-aria-components` does not re-export; `react-aria` is a direct
    dependency of the frontend.

## Security Considerations

No relevant security implications. The font is self-hosted, so the app
sends no requests to font services.

## Open Questions

-   [x] How do plugins share the host's single runtime instance of
    the design system? Through the import map of the SPA, which
    resolves `@kcms/ui/` to the host's copy (ADR 012).
-   [ ] How do the public PHP pages reuse the CSS variables?
-   [ ] How is the primary colour configured?

## References

-   [woof demo app](https://github.com/perrystreetsoftware/woof-demo)
-   [vanilla-extract](https://vanilla-extract.style/)
-   [React Aria Components](https://react-spectrum.adobe.com/react-aria/)
-   [UI SDK](https://ui-sdk.dev/)
-   [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
-   [Storybook accessibility testing](https://storybook.js.org/docs/writing-tests/accessibility-testing)
-   002_frontend_technology_stack.md
-   012_plugin_frontend_extension_api.md
-   026_source_layout.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Keep every UI library   Project stakeholders
                          inside the design
                          system
  2026-12-21              Move the design system  Project stakeholders
                          to frontend/src/design-
                          system
  2026-12-20              Refer to the form       Project stakeholders
                          decision in ADR 002
  2026-12-20              Share @kcms/ui with     Project stakeholders
                          plugins through the
                          import map
  2026-12-20              Check the end-to-end    Project stakeholders
                          pages with axe
  2026-12-20              Describe the i18n API   Project stakeholders
  2026-12-20              List the ARCH-24 to     Project stakeholders
                          ARCH-26 rules
  2026-12-20              Stack the themes of     Project stakeholders
                          views, templates, and
                          pages; capture each
                          theme per width
  2026-12-20              Name the style role     Project stakeholders
                          prop appearance
  2026-12-20              Make icons glyph data   Project stakeholders
                          drawn by AtomIcon
  2026-12-20              List the ARCH-22 rules  Project stakeholders
  2026-12-20              Capture views,          Project stakeholders
                          templates, and pages
                          at two widths; record
                          the screenshot
                          mechanism
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
