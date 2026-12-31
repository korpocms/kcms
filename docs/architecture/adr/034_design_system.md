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
-   Light and dark themes are needed, and every installation chooses its
    primary colour, so it matches the colours of the association.
-   Screens must be previewable from fixed states in Storybook (ADR 026)
    and checked by screenshots.
-   The public pages rendered by PHP (ADR 021) need CSS too and should
    share the design values and the primary colour of the installation.

The structure follows the atomic design system of the
[woof demo app](https://github.com/perrystreetsoftware/woof-demo), a
Jetpack Compose project, adapted to React.

The rules above keep screens consistent, but none of them makes a screen
look good. The app will have many management screens that list, show,
and edit records. Each screen that solves this on its own drifts in
layout, density, and feedback, and screenshot baselines only freeze
whatever was built. The design system needs a quality bar that reviews
can apply and a small set of patterns that screens must use.

## Decision Drivers

-   Every visual value has one source, so themes and a later colour
    configuration change it in one place.
-   Accessibility (WCAG 2.2 AA) is built in and checked automatically
    wherever possible.
-   Components are hard to misuse: variations are named, not free-form.
-   No runtime cost or server requirement beyond static files (ADR 005).
-   A stable public API for plugins.
-   Libraries that are maintained and do not dictate the folder layout.
-   Screens look at least as good as a current, well-made component
    kit, and a reviewer can tell whether they do.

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

### Visual quality bar

#### Option 1: shadcn/ui as a benchmark, rebuilt on our own

[shadcn/ui](https://ui.shadcn.com/) is a widely used, well-made set of
components and page examples. It serves as the benchmark that reviews
compare our components and patterns against. We build our own versions
on our tokens and React Aria. No code, token values, styles, or assets
are copied.

**Advantages:**

-   A concrete, public reference that a reviewer can open next to a
    story.
-   Its examples cover the management screens the app needs: data
    tables, forms, dialogs, side panels, and settings pages.
-   Nothing is copied, so the app carries no third-party design code
    and owes no attribution for it.
-   Keeps the decisions on styling and building blocks above.

**Disadvantages:**

-   Rebuilding takes more work than copying.
-   "As good as" is a review judgement, not an automatic check.

#### Option 2: Use shadcn/ui directly

Copy its components into the design system, as the kit intends.

**Advantages:**

-   The look is there at once.

**Disadvantages:**

-   Needs Tailwind and Radix, which the styling and building-block
    decisions above rejected, and `className` on every component.
-   Copied code is third-party code that must be credited and kept in
    sync by hand.

#### Option 3: No benchmark

Keep the structural rules and judge the look case by case.

**Advantages:**

-   No extra work.

**Disadvantages:**

-   Nothing raises the quality; screenshot baselines freeze whatever
    is built first.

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
    licence), which stays hidden behind them: only `glyphs.ts` imports
    it. `glyph-svg.ts` holds the
    one drawing of a glyph: `AtomIcon` uses it, and so do atoms that
    show a glyph, since atoms may not render `AtomIcon`.
-   **`atoms/`:** the smallest components, named `Atom*`, such as
    `AtomText`.
-   **`molecules/`:** components composed of atoms, named `Mol*`.
-   **`organisms/`:** larger sections, named `Org*`.
-   **`templates/`:** page layouts, named `Template*`.
-   **`root/`:** `KcmsUiRoot`, which sets theme and locale, connects
    the links to the app's navigation (ADR 050), and the only font
    import.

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
    `DateRangePicker`, `CheckboxField`, `CheckboxGroup`, `SwitchField`,
    `RadioGroup`, `DialogTrigger`, `MenuTrigger`, `TooltipTrigger`, and
    `Form`.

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
-   The primary colour is step 700 of a ramp in the light theme, and step
    300 with step 950 on it in the dark theme. The default ramp is a
    cool, deep violet. The themes read the ramp from the CSS variables
    `--kcms-brand-50` to `--kcms-brand-950`, with violet as the
    fallback, so a style sheet can replace it.
-   The grey of backgrounds, surfaces, text, outlines, shadows, and the
    light backdrop follows the hue of the primary colour. It is
    calculated: every step keeps its lightness and its faint tint, and
    only its hue turns with the brand; graphite tints it less. The themes
    read it from `--kcms-neutral-50` to `--kcms-neutral-950` in the same
    way.
-   Colours with a meaning of their own do not follow the brand: danger,
    success, warning, and the series of charts.
-   Administrators choose the primary colour for the whole installation
    in Konfiguration › Allgemein from eight fixed themes: violet, the
    default, dark red, pink, light green, green, blue, light blue, and
    graphite. Each is offered by its name with a swatch of its primary
    colour beside it; the swatch is never the only signal. Light or
    dark stays with the operating system. The page links the
    render-blocking style sheet `/content/appearance/theme.css`
    (ADR 041), which sets the variables, so the first paint already has
    the right colours.
-   The public pages rendered by PHP, including the update notice, link
    the same style sheet and `/app/public-site.css`, a static file of
    the release. It holds design tokens as CSS variables with stable
    names, `--kcms-color-primary` for example, and the styles of a
    simple page. Its primary colour reads the `--kcms-brand-*`
    variables and its other colours the `--kcms-neutral-*` variables,
    and it follows `prefers-color-scheme` like the app.
-   The font is Inter, self-hosted with `@fontsource-variable/inter`.
    It is exchangeable: the font family is a token backed by one
    primitive font stack, and only `root/fonts.ts` imports the font.
-   Overlays render inside the `KcmsUiRoot` element, so they keep the
    theme.

### Visual quality bar

-   Every component and every screen pattern looks at least as good as
    its counterpart in shadcn/ui, in both themes and at both screenshot
    widths. shadcn/ui is only the benchmark: we build our own components
    on our tokens and React Aria.
-   Nothing is copied from shadcn/ui: no code, token values, styles,
    class names, or assets. shadcn/ui is named only in this ADR, not in
    code, stories, or messages, so the app neither uses nor credits it.
-   Our own token values aim at the qualities that make such kits look
    calm and readable:
    -   a neutral grey ramp for surfaces, borders, and secondary text
        that carries a trace of the primary colour's hue;
    -   a pale, tinted ground behind the navigation, on which the page
        and its record panel stand as white cards (dark theme: the
        same in steps of dark grey);
    -   thin borders and soft, low shadows instead of strong outlines;
    -   a soft, uniform corner radius, larger for the cards of the page
        than for controls;
    -   flat sections: a heading row and label and value rows divided by
        hairlines, without a box of their own;
    -   a compact type scale for app screens, with a muted tone for
        secondary text;
    -   a dense, regular spacing scale.
-   The primary colour is used sparingly, whichever it is: for the one
    primary action of a view, the selection, and the focus ring.

### Screen patterns

-   Screens are built from a fixed set of patterns. A pattern is a
    template together with the organisms that fill it. The templates are:
    -   `TemplateAppShell`: the frame with the navigation around every
        logged-in screen. From the width of the sidebar and a narrow
        column of content on, the sidebar stands beside the content,
        which is a card on the ground of the window, with a slot for a
        record panel beside it. Below that, on a phone, a sticky top
        bar shows the brand and a menu button that opens the navigation
        and the account over the whole screen. An optional notice, a
        short text about the app as a whole, such as that a file transfer
        keeps other requests waiting (ADR 051), lies over the top of the
        page while it applies. It moves nothing and takes no focus;
        assistive technology announces it politely.
    -   `TemplateCenteredContent`: one task on its own, such as login or
        setup.
    -   `TemplateCollection`: a list of records. A header with title,
        short description, and the primary action; a toolbar with
        search and filters; a data table with sortable columns and a
        menu of actions per row; pages once the list is longer than one
        page. A record picked in the list opens in a record panel
        beside it, in titled sections of label and value rows, each
        with its own edit action; on a phone the panel fills the
        screen.
    -   `TemplateEmbedded`: what one feature places into another
        feature's screen: a section within the host's layout, the dialog
        or side panel that edits it, and its toast. It adds no layout of
        its own; the host screen places the section.
    -   `TemplateFeed`: a page that reads as a feed, such as the start
        page. A header, then content that scrolls on without end, such
        as the timeline, whose parts, such as a card beside each
        semester, stick to the top of the screen while it scrolls, or
        the overview's cards of equal height in `OrgSectionGrid`.
    -   `TemplateProfile`: a page about one person or thing, such as a
        profile or a veranstaltung. A header with the name, then the
        sections about them, each placed by the feature it belongs to
        with its own edit button (ADR 036).
    -   `TemplateSettings`: settings in sections, each with title and
        description beside its fields.
-   Every template takes its header as data (`PageHeaderProps`: title,
    an optional count after it, description, badges, a leading date
    block or glyph tile, back, primary and secondary actions, which may
    be uploads, and controls) and draws it, so every page has the same
    top. `TemplateProfile` adds a person slot for a profile's card and
    an aside beside the sections. Pages in the main
    navigation have no back button; every page reached from another
    page has one above its title, named after the page it returns to,
    such as "‹ Personen" or the parent folder's name. There are no
    breadcrumbs.
-   A record picked on a page, such as a person, a veranstaltung, or a
    folder's info, opens in `OrgRecordPanel`. Where the window keeps the
    sidebar, the panel, and one and a half narrow columns of page side
    by side, it stands beside the page as a second card, and the page
    stays usable, so the next record is one press away. Like the page
    header, its title can lead with a date block or a glyph tile. In a
    narrower window it lies over the dimmed page; on a phone it fills
    the screen. Its title row holds a menu for actions such as Duplizieren
    and Löschen, an expand button where the record has a page of its
    own, which opens that page, and the close button, the panel's only
    close. Bearbeiten is the primary button of its footer. Forms that
    change the record open over it as a modal, so a press elsewhere
    never drops what was typed. Its glyph buttons show their names as
    tooltips. Its title is a heading of level 2, so the sections of the
    record are of level 3 in it and of level 2 on a page. The record
    open in it is marked in the list by a ring in the primary colour
    besides its tint, so the mark does not rest on colour alone, and by
    `aria-current` on its link.
-   Within the patterns, these interactions are the same on every
    screen:
    -   **Editing:** a dialog for up to about six fields, a side panel
        for longer forms. Every field has a label, an optional hint, and
        its error below it. The footer holds Cancel and the primary
        Save, aligned to the end. Saving disables Save and keeps the
        input. Closing with unsaved input asks first.
    -   **Destructive actions:** a confirm dialog that names the record
        and the consequence, with the destructive button appearance and
        the focus on Cancel.
    -   **Feedback:** success is a short toast; a failure the user must
        act on is a notice in place; field errors stay in their fields.
    -   **Loading:** placeholders in the shape of the content, so the
        layout does not jump; no page-wide spinner.
    -   **Empty:** an empty state that explains the list and offers its
        primary action.
-   A new template or a new interaction pattern is added to this list
    first, in the change that builds it.
-   Plugins use the same templates and interactions. The architecture
    rules check only first-party code.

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
-   For now, only stories of the design system are compared with their
    screenshot baselines. Feature views and pages still have stories,
    play functions, and axe checks, but their screens change too often
    during early development for baselines to catch more than intended
    changes. On 2027-01-08 every story is compared again: from then on
    CI fails until feature views and pages have baselines, or a revision
    of this ADR sets a new date.
-   Storybook runs axe on every story in both themes and fails on any
    violation.

### Rules

The rules of this ADR are rows ARCH-22 to ARCH-28 of the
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
    `*.css.ts` files, Lucide only in `icons/glyphs.ts`, and props use
    no type of React Aria or vanilla-extract.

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

ARCH-28 keeps screens on the screen patterns. Its TypeScript
architecture rule is:

-   `TemplatesAreListed`: the `templates/` layer holds only the
    templates listed under Screen patterns. Together with
    `ScreensUseTemplates`, every screen uses one of them.

The visual quality bar is a review rule. A change that adds or changes
a component, a template, or a token is reviewed in Storybook next to
the shadcn/ui counterpart named in the Implementation Notes, in both
themes and at both widths, against this checklist:

-   One primary action per view; everything else is secondary.
-   Edges line up on the spacing scale; nothing is placed by eye.
-   Secondary information is muted, so the main content stands out.
-   Numbers and dates are aligned to the end in tables and formatted
    with `useFormat`.
-   Loading, empty, and failed states are designed, not left blank.
-   The dark theme is as calm as the light one, not an inverted copy.

Once approved, the screenshot baselines of ARCH-26 hold the result.

### Out of scope

-   Free choice of the primary colour: only the fixed themes are
    checked for contrast.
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

The structural rules keep screens consistent but cannot judge their
look. A public benchmark gives reviews a concrete reference, and a
fixed set of screen patterns means the bar is met once per pattern
instead of once per screen. Rebuilding instead of copying keeps the
styling and building-block decisions intact and the app free of
third-party design code.

## Consequences

### Positive Consequences

-   One place per visual value; themes and the choice of the primary
    colour change only tokens.
-   Contrast and axe checks fail CI before inaccessible UI ships.
-   Plugins get the same components and theme as the host.

### Negative Consequences / Trade-offs

-   A vanilla-extract build plugin in Vite, Storybook, and Vitest.
-   Every new variation needs a role; one-off styling is not possible.
-   Import paths carry file extensions.
-   Reaching the visual quality bar means rebuilding components and
    tuning tokens by hand; it is reviewed, not checked automatically.
-   A screen that fits no pattern needs a change to this ADR first.

### Neutral Consequences

-   The design system is type-checked by `npm run build` and linted by
    `npm run check` from `frontend/`, together with the rest of the app;
    the Biome configuration lives at the repository root.

## Implementation Notes

The shadcn/ui counterparts that reviews compare against:

| Ours | shadcn/ui counterpart |
| --- | --- |
| `TemplateAppShell` | Sidebar blocks |
| `TemplateCenteredContent` | Login blocks |
| `TemplateCollection` | Tasks example, Data Table |
| `TemplateEmbedded` | A card section with its Sheet |
| `TemplateFeed` | Activity feed of the Dashboard example |
| `TemplateProfile` | Card stack of the Cards example |
| `TemplateSettings` | Forms example |
| `OrgRecordPanel` | Sheet, beside the page where it fits |
| Editing in a dialog or side panel | Dialog, Sheet, Field |
| Destructive actions | Alert Dialog |
| Feedback | Sonner, Alert |
| Loading and empty | Skeleton, Empty |
| Atoms and molecules | The component of the same purpose |

-   Components still missing for the patterns, each built on React Aria
    when it is first needed: data table, menu, confirm dialog, toast,
    badge, loading placeholder, pagination, checkbox, switch, radio
    group, date picker, combo box, tabs, and tooltip. React Aria widgets whose parts are not in the
    container list, such as `Table`, `Menu`, and `Tabs`, are wrapped
    whole by one atom.
-   Theme values in `tokens/light.ts` and `tokens/dark.ts` are plain
    objects without vanilla-extract, so tests in Node can import them.
-   `tokens/contrast.ts` lists every colour pair drawn on top of each
    other with its minimum ratio: 4.5:1 for text, 3:1 for outlines,
    focus indicators, and other non-text items. Add a pair whenever a
    component draws a colour on a background not listed yet. Every pair
    is checked with the primary colour and the grey of every brand.
-   `primitives/brand.ts` holds the ramp of each brand, its hue, and the
    strength of its tint; `primitives/neutral.ts` calculates the grey
    from them in OKLCH, starting from the grey of violet.
-   The style sheet of each theme is generated from
    `primitives/brand-variables.ts` by `npm run theme:generate` during development
    and committed to
    `backend/src/Features/Association/Presentation/Theme/`; an
    installation never generates it. `scripts/theme-css.test.ts` fails
    while a file is not current.
-   The same command and test cover `frontend/public/public-site.css`,
    generated by `scripts/public-site-css.ts` from `tokens/light.ts` and
    `tokens/dark.ts`. Vite copies it into the built app unchanged. It
    holds only the tokens the public pages use: add a token there when a
    page needs it, never a colour in PHP. It loads no font, so the pages
    use Inter only where it is installed and the system font otherwise.
-   The theme is the `theme` of `config/instance.php` (ADR 019).
    `association.settings.get` and `association.settings.save` read and
    write it; an unknown value counts as violet. After a save that
    changed it, `core/theme` loads the style sheet again in the open
    page. Storybook links no style sheet: its preview sets the same
    variables from the global `brand`, violet unless the toolbar or a
    story chooses another. The stories Foundations/BrandColors show the
    primary button, the selection, the focus ring, surfaces, and text
    with every brand in both themes.
-   The `swatch` tokens hold the primary colour of every ramp per theme.
    They do not follow the chosen ramp.
-   `index.html` links the style sheet with `vite-ignore`, so Vite
    neither moves it below `/app/` nor bundles it.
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
-   `AtomQrCode` draws a QR code dark on white in both themes, because
    many scanners fail on inverted codes. Its colours are the tokens
    `qrModule` and `qrBackground`.
-   `KcmsUiRoot` uses `UNSAFE_PortalProvider` from `react-aria`, which
    `react-aria-components` does not re-export; `react-aria` is a direct
    dependency of the frontend.
-   `KcmsUiRoot` takes an optional `navigate: (href: string) => void`
    and passes it to React Aria's `RouterProvider`, so the links of the
    design system move within the app instead of loading the page; the
    app decides which addresses are its own (ADR 050).

## Security Considerations

No relevant security implications. The font is self-hosted, so the app
sends no requests to font services.

## Open Questions

-   [x] How do plugins share the host's single runtime instance of
    the design system? Through the import map of the SPA, which
    resolves `@kcms/ui/` to the host's copy (ADR 012).
-   [x] How do the public PHP pages reuse the CSS variables? Through the
    generated style sheet `/app/public-site.css`, whose variables have
    stable names (see Styling and themes).
-   [x] How is the primary colour configured? Administrators choose a
    fixed theme for the installation, delivered as a style sheet (see
    Styling and themes).

## References

-   [woof demo app](https://github.com/perrystreetsoftware/woof-demo)
-   [vanilla-extract](https://vanilla-extract.style/)
-   [React Aria Components](https://react-spectrum.adobe.com/react-aria/)
-   [UI SDK](https://ui-sdk.dev/)
-   [shadcn/ui](https://ui.shadcn.com/), the visual benchmark
-   [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
-   [Storybook accessibility testing](https://storybook.js.org/docs/writing-tests/accessibility-testing)
-   002_frontend_technology_stack.md
-   012_plugin_frontend_extension_api.md
-   026_source_layout.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-31              Compare screenshots     Project stakeholders
                          only for the design
                          system until
                          2027-01-08

  2026-12-29              Give the pages of the   Project stakeholders
                          Website feature the
                          tokens for outlines,
                          errors, and buttons

  2026-12-29              Turn the greys with     Project stakeholders
                          the hue of the primary
                          colour

  2026-12-29              Share the tokens with   Project stakeholders
                          the public PHP pages in
                          a generated style sheet

  2026-12-29              Offer eight themes      Project stakeholders
                          with swatches; switch
                          them in Storybook

  2026-12-29              Choose the primary      Project stakeholders
                          colour per installation
                          from fixed themes

  2026-12-29              Read the primary colour Project stakeholders
                          from brand variables,
                          with violet as fallback

  2026-12-29              Give the app shell a    Project stakeholders
                          notice about the app
                          as a whole

  2026-12-27              Overview cards in       Project stakeholders
                          TemplateFeed; record
                          panel fills a phone's
                          screen, nests headings,
                          rings the open record
  2026-12-27              List the header         Project stakeholders
                          options; leading date
                          or glyph beside titles
  2026-12-27              Restyle: tinted greys,  Project stakeholders
                          the page as a card on a
                          tinted ground, flat
                          sections; headers as
                          data with one back rule;
                          record panels beside the
                          page
  2026-12-27              Remove                  Project stakeholders
                          TemplateMasterDetail;
                          records open in a
                          record panel beside
                          the collection
  2026-12-27              Show the sidebar only   Project stakeholders
                          where a narrow column
                          fits beside it
  2026-12-26              Let the root connect    Project stakeholders
                          links to the app's
                          navigation (ADR 050)

  2026-12-24              Add the QR code         Project stakeholders
                          component
  2026-12-22              Centre master-detail    Project stakeholders
                          pages; open records on
                          their own on phones
  2026-12-22              Open the app shell's    Project stakeholders
                          navigation from a menu
                          on phones
  2026-12-22              Add TemplateFeed for    Project stakeholders
                          the start page's
                          timeline
  2026-12-22              Import Lucide only in   Project stakeholders
                          icons/glyphs.ts
  2026-12-22              Add TemplateProfile for Project stakeholders
                          the profile page
  2026-12-22              Add TemplateEmbedded    Project stakeholders
                          for sections one
                          feature places into
                          another's screen
  2026-12-21              Compare screenshots     Project stakeholders
                          only for the design
                          system until
                          2027-01-01
  2026-12-21              Share one glyph drawing Project stakeholders
                          helper among atoms
  2026-12-21              Allow the CheckboxField Project stakeholders
                          and SwitchField
                          containers
  2026-12-21              Set shadcn/ui as the    Project stakeholders
                          visual benchmark; fix
                          the screen patterns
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
