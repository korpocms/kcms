# AGENTS.md

Guidance for coding agents working in this repository. Keep this file short;
link to the detailed documents instead of repeating them.

## Project

KCMS (Korporations-CMS) is a self-hosted content management system for German
student associations. See the [README](README.md) for its purpose.

It is a modular monolith: a PHP 8.5 backend serves the JSON API and renders
public pages, a React/TypeScript app built with Vite serves logged-in users at
`/app/`, and data lives in MariaDB or MySQL plus persistent file storage.

## Hard Constraints

These come from the agreed design decisions, even where their ADRs are still
marked as proposed. Do not work around them; propose an ADR change instead.

- **Shared hosting:** production runs on ordinary PHP hosting. It must not
  need Node.js, a long-running process, or server configuration beyond
  `.htaccess` ([ADR 005](docs/architecture/adr/005_shared_hosting_deployment_architecture.md)).
- **Route ownership:** `/app/` is the React app, `/api/` is the PHP API,
  `/content/` delivers files through owner prefixes that features
  register ([ADR 041](docs/architecture/adr/041_content_delivery_entry.md)),
  `/feeds/` delivers calendar feeds ([ADR 038](docs/architecture/adr/038_events_and_calendar_feeds.md)),
  `/dav/` answers apps that sync contacts or the calendar ([ADR 046](docs/architecture/adr/046_contacts_sync.md))
  or open the Dateiablage as a drive ([ADR 052](docs/architecture/adr/052_files_over_webdav.md)),
  and every other path is a public page rendered by PHP. Features never
  add top-level routes, and plugins never own public
  routes ([ADR 021](docs/architecture/adr/021_public_page_rendering_and_seo.md)).
- **No loopback requests:** server-side code never sends HTTP requests to its
  own instance; use in-process APIs ([ADR 024](docs/architecture/adr/024_no_loopback_requests.md)).
- **Explicit migrations:** schema changes happen only through versioned
  migrations, never on normal application startup
  ([ADR 007](docs/architecture/adr/007_database_schema_and_migrations.md)).
- **Durable data stays outside code:** configuration and uploaded files live
  in persistent storage, separate from replaceable release files
  ([ADR 019](docs/architecture/adr/019_persistent_installation_storage.md)).
- **Server-side authorization:** enforce every permission in PHP; hiding UI
  is never access control.

## Repository Map

```text
backend/          PHP application code, its OpenAPI spec, tests, and Composer/PHPStan config
frontend/         React app, design system, Storybook stories, and e2e tests
public/           Web root: public and API front controllers, .htaccess rules
docker/           Images for Apache, PHP-FPM, and the e2e runner
compose*.yaml     Local development, built-app, and e2e environments
docs/architecture ADRs and the architecture enforcement matrix
docs/product      Product requirements documents (PRDs)
```

## Commands

Start the development environment with `cp .env.example .env` (first run
only) and `docker compose up --build`. The app is served at
<http://localhost:5173/>.

Run the checks for the part you changed before considering work done.

npm packages are workspaces with one lock file at the repository root.
Install them from the repository root:

```sh
npm ci
```

Frontend, from `frontend/`:

```sh
npm run check            # Biome lint and format check
npm run build            # type check and production build
npm run api:lint         # Redocly lint of the OpenAPI spec in api/
npm run test:architecture  # TypeScript architecture rules
npm run test:unit        # unit tests (*.test.ts) in Node
npm run test:storybook   # component tests in Chromium
npm run test:visual      # story screenshots in the Playwright Docker image
```

PHP, through the PHP container from the repository root:

```sh
docker compose run --rm --no-deps php composer install
docker compose run --rm --no-deps php composer validate
docker compose run --rm --no-deps php composer format:check
docker compose run --rm --no-deps php composer analyse   # PHPStan level 10, PHPat and PHPStan architecture rules
docker compose run --rm --no-deps php composer test      # PHPUnit, PHPUnit architecture rules
```

End-to-end tests and all other details are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Architecture Rules

The PHP backend and the React frontend each have their own module graph:

- **`core` modules** hold reusable technical capabilities and never depend on
  features.
- **Feature modules** hold one business capability each and never depend on
  other features. Each has exactly three layers: `Presentation` (L2),
  `Domain` (L1), and `DataAccess` (L0). Dependencies point downward only;
  `Presentation` never uses `DataAccess` directly.
- **`app`** composes features and coordinates workflows that span them.
- **Facades:** a feature's facade and external model are its only public
  surface for other modules.
- **Plugins** are outside the module graph. First-party code never imports
  plugin code; plugins integrate through versioned contracts. The plugin
  system itself is deferred: no plugin code exists until its boundary is
  redesigned.
- **Restricted modules:** outgoing HTTP goes only through the core networking
  module, browser storage only through the core storage module, and TanStack
  Query only through the core query module.

The [architecture enforcement matrix](docs/architecture/architecture-enforcement.md)
is the authoritative list of rules and how they are checked. The PHP rules
run with `composer analyse` and `composer test`, the TypeScript rules with
`npm run test:architecture`. A failing rule prints what it requires, why,
how to fix it, and a bad and a good example. Fix the code; never add
exceptions to make a change pass. To add a rule, follow
[Adding a Rule](docs/architecture/architecture-enforcement.md#adding-a-rule).

## Documentation Workflow

- **PRDs** in `docs/product/` describe user problems and product behavior.
  Follow the guidelines in [docs/product/README.md](docs/product/README.md).
- **ADRs** in `docs/architecture/adr/` record technical decisions. Start new
  ADRs from `000_template.md`, number them sequentially, and add them to the
  [ADR index](docs/architecture/adr/README.md).
- Update the affected ADR or PRD in the same change as the behavior it
  describes. Add a revision history entry for every ADR change.
- Do not change the decision of an accepted ADR. Write a new ADR that
  supersedes it.
- Keep Markdown lists on separate lines, one item per line. Inline lists
  (`text: - a - b`) break when the documents are converted.

## Change Conventions

- Match the style, naming, and comment density of the surrounding code.
- Reuse one flow per action: an action started from several places opens
  the same component with the context filled in, never a variant per
  place (see the [PRD guidelines](docs/product/README.md#guidelines)).
- Follow the [code style guide](docs/code-style.md). In short: return
  typed failures instead of throwing; throw only `Unrecoverable` for bugs.
- Commit messages are a single subject line with no body:
  - **Start with a [gitmoji](https://gitmoji.dev/)**, followed by a short
    message in imperative mood ("Add …", not "Added …").
  - **Keep the subject short:** aim for about 50 characters, concise but
    descriptive.
  - **Never use "and".** If you need it, raise the level of abstraction or
    split the work into separate commits: one concept per commit.
- Regenerate Playwright and story screenshot baselines only for a
  reviewed, intentional visual change.
- Do not weaken checks to make a change pass: no lowered PHPStan level, no
  disabled Biome rules, no skipped tests. Fix the cause instead.

## Do Not Touch

- `.env` and other secrets. Change `.env.example` for new settings.
- Generated or installed files: `vendor/`, `node_modules/`, `frontend/dist/`,
  `storybook-static/`, `public/app/`, `backend/var/`, `frontend/test-results/`.
- Lock files, except through `npm` or `composer` commands.
