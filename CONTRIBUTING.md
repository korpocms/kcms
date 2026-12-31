# Contributing to KCMS

## Contribution Guidelines

These guidelines are a first draft and will grow with the project.

- Report bugs and propose features in the [issue tracker](../../issues).
  Open an issue before starting larger changes so the approach can be
  agreed first.
- Product behavior is described in the [product requirements](docs/product/README.md),
  and technical decisions in the [architecture decision records](docs/architecture/adr/README.md).
  Changes that affect a recorded decision update the relevant document or
  add a new one.
- Architecture rules are enforced by automated checks described in the
  [architecture enforcement matrix](docs/architecture/architecture-enforcement.md).
- All quality checks and tests described below must pass before a change
  is merged. The GitHub Actions workflow runs them on pull requests.
- By contributing, you agree that your contributions are licensed under
  the [GNU Affero General Public License](LICENSE), version 3 or (at
  your option) any later version.

## Local Manual Environment

The Docker Compose setup is for local development only; production runs on ordinary PHP hosting without Docker or Node.js ([ADR 005](docs/architecture/adr/005_shared_hosting_deployment_architecture.md)). It is meant for long-lived manual use. Its database and installation storage persist between sessions. Automated tests should use a separate disposable environment so they cannot affect manual work.

1. Optionally, copy `.env.example` to `.env` to change settings. Every setting has a default in `compose.yaml`.
2. Run `docker compose up --build`. On the first start, the PHP container installs the Composer dependencies into `backend/vendor`.
3. Open the public site at [http://localhost:5173/](http://localhost:5173/). Apache serves its PHP front controller at `/` and does not redirect to the application.
4. Open the logged-in React app at [http://localhost:5173/app/](http://localhost:5173/app/). Apache proxies that path to Vite during manual development, including hot reload; `/api/` remains on PHP.
5. To exercise the built app, run `docker compose exec frontend npm run build`, then start Apache without the Vite proxy using `docker compose -f compose.yaml -f compose.built.yaml up --build`.
6. The API and database connection check is available at [http://localhost:5173/api/health](http://localhost:5173/api/health).
7. Storybook, the design system's component workshop, is served at [http://localhost:6006/](http://localhost:6006/).
8. Mailpit catches every mail the development environment sends, such as test mails; read them at [http://localhost:8025/](http://localhost:8025/). Without `config/mail.php`, the development release sends to Mailpit through `MAIL_HOST` and `MAIL_PORT` ([ADR 031](docs/architecture/adr/031_mail.md)).

By default the database is MariaDB 10.11. To use MySQL instead, set `DB_ENGINE=mysql` and `DB_IMAGE=mysql:8.0` in `.env`, then run `docker compose up --build`. The two engines use separate named database volumes. `docker compose down -v` removes the selected engine's database and the persistent installation storage, so use it only when you want to delete that local data.

Only the web server (port 5173, and 5443 for HTTPS), Storybook (6006), and the Mailpit web UI (8025) are published to the host. The HTTPS port has a self-signed certificate for apps that refuse plain HTTP, such as macOS Contacts with `https://localhost:5443/dav/`; confirm the certificate warning once. PHP, the database, and Mailpit's SMTP port communicate over Docker's private network; use `docker compose exec database` for database CLI access.

After the setup, `docker/dev/sample-data.sql` adds four sample members with linked accounts: a Fux, a Bursch, the Senior, and the Fuchsmajor of the current semester. The file lists their logins. It also adds 30 members without accounts in every kind of status, including statuses that do not count as member, such as the Damenflor. It also adds events around today, among them a weekly Stammtisch with a skipped date and a cancelled Convent, and lets the member statuses see internal events and the Senior manage them. It also fills in profiles with pictures, KV numbers, the Bierfamilie, emergency contacts, offices of this and the previous semester, open registration requests, and repeating events. It also adds a few invented Korporationen and past and coming Chargiertermine that some of the sample members take part in; Burschen, Inaktive Burschen, and Alte Herren see these dates, and the Senior manages them. It reuses statuses, positions, and the current semester by name, and running it again changes nothing. Load it from the repository root with `docker/dev/load-sample-data.sh`: it loads the SQL into MariaDB or MySQL and copies the profile pictures from `docker/dev/sample-photos/` into the storage, since pictures are files, not rows. The four members with accounts get profile data, Leibbursch links, and emergency contacts; every member status may edit its own profile and Bierfamilie.

## Frontend Quality Checks

The npm packages are managed as [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces): the root `package.json` lists `frontend/`, and a single `package-lock.json` at the repository root locks it. Install the dependencies once from the repository root:

```sh
npm ci
```

The frontend toolchain uses Biome for linting and formatting. Run the following from `frontend/`:

```sh
npm run lint
npm run format
npm run format:check
npm run check
npm run build
npm run test:architecture
npm run test:unit
npm run api:lint
npm run api:generate
npm run api:check
npm run theme:generate
npm run storybook
npm run test:storybook
npm run build-storybook
```

`npm run format` updates files; `npm run format:check` reports formatting issues without changing files. `npm run check` combines linting and formatting checks. `npm run test:architecture` runs the TypeScript architecture rules on the source, the OpenAPI spec, and their fixtures. `npm run test:unit` runs the unit tests of plain TypeScript code, the `*.test.ts` files next to the code in `src/` and `scripts/`, with Vitest in Node. `npm run theme:generate` writes the style sheets of the colour themes from `src/design-system/primitives/` into the backend and the one of the public PHP pages, `public/public-site.css`, from `src/design-system/tokens/`; commit them with the changed ramp or token, or `npm run test:unit` fails. `npm run icons:generate` likewise writes the icons of the public pages from `src/design-system/icons/glyphs.ts` into a template of the backend. The spec lives next to the PHP code: one `openapi.yaml` per feature in `backend/src/Features/<Feature>/Presentation/Api/`, shared errors in `backend/src/Core/Http/PublicApi/`, and the header in `backend/src/App/Presentation/`; `npm run api:compose` composes them into `tools/openapi/dist/openapi.yaml`. Permissions are not part of the spec: each feature lists them in `backend/src/Features/<Feature>/Domain/permissions.yaml`, from which `npm run api:generate` also generates the PHP enum and the TypeScript constants. `npm run api:lint` lints the composed spec with Redocly CLI. `npm run api:generate` regenerates the code derived from the spec, PHP through the PHP container, and `npm run api:check` fails if the committed generated code is not current; commit generated files with the spec change and never edit them ([tools/openapi/README.md](tools/openapi/README.md)). `npm run storybook` opens the component workshop, `npm run test:storybook` runs the stories and their interaction assertions in Chromium, and `npm run build-storybook` verifies the static Storybook build. The GitHub Actions workflow runs these checks and builds on pull requests.

## Story Screenshot Tests

Every Storybook story is compared with committed screenshot baselines. The screenshots are taken in the pinned Playwright Docker image, so they match locally and in CI; `npm run test:storybook` on the host runs the stories without screenshots. Run the comparison from `frontend/`:

```sh
npm run test:visual
```

A story is captured once at its natural size, with the light and the dark theme side by side. Stories of views, design system templates, and pages set `parameters: { screenshot: { widths: [390, 1280] } }` in their meta instead: they show the two themes stacked, each at the full width, and are captured once per width and theme; the architecture rule `StoriesAreScreenshotTested` (ARCH-26) checks this. The baselines live in `frontend/tests/screenshots/`, under the repository path of the stories file. A failing comparison writes the actual image and a diff to `frontend/test-results/screenshots/`; the GitHub Actions workflow uploads them as an artifact.

Update the baselines only for a reviewed, intentional visual change, and review the changed images in the same change:

```sh
npm run test:visual:update
```

## End-to-End Browser Tests

The E2E environment is a separate Docker Compose project from the manual development stack. It serves the production frontend build through Apache and PHP-FPM, backed by an isolated database. Playwright and its browser run in a pinned Linux container to keep screenshot comparisons on the same OS and browser version locally and in CI.

From the repository root, install the dependencies, build the app, and start the E2E stack:

```sh
npm ci
(cd frontend && npm run build)
docker compose -f compose.e2e.yaml up --build --abort-on-container-exit --exit-code-from e2e
```

The GitHub Actions workflow runs this browser journey against both MariaDB 10.11 and MySQL 8.4. It checks navigation from the public page into `/app/`, which leads to the setup on the fresh installation, completes the setup with the code that the tests read from `public/kcms-setup-code.php`, logs in, and logs out. It verifies the live API/database health, checks the public page, every setup step, the login, and the shell with axe against WCAG 2.x A and AA, the public page, setup code, login, and shell pages in the light and the dark colour scheme, and compares screenshots for the public page and the setup code page. The tests share one installation and run in order, so remove the volumes before running them again. The browser shares the network of the web server and opens the app as `http://localhost`, a secure context that keeps the `__Host-` cookies. To remove the isolated containers and database volume after a local run:

```sh
docker compose -f compose.e2e.yaml down --volumes --remove-orphans
```

After reviewing an intentional visual change, regenerate the screenshot baselines from the repository root with `docker compose -f compose.e2e.yaml run --build --rm e2e npm run test:e2e -- --update-snapshots`.

## PHP Quality Checks

The PHP project requires PHP 8.5, so run Composer and PHPStan through the PHP container when the host PHP version is older:

```sh
docker compose run --rm --no-deps php composer install
docker compose run --rm --no-deps php composer validate
docker compose run --rm --no-deps php composer format
docker compose run --rm --no-deps php composer format:check
docker compose run --rm --no-deps php composer analyse
docker compose run --rm --no-deps php composer test
docker compose run --rm php composer test:integration
```

`composer validate` checks `composer.json` and the lock file. `composer format` applies the PHP-CS-Fixer `@PhpCsFixer` style; `composer format:check` checks formatting without changing files. `composer analyse` runs PHPStan at level 10 with the PHPat and PHPStan architecture rules, and `composer test` runs PHPUnit with the unit tests and the PHPUnit architecture rules, including the fixtures of the PHPStan-based rules. `composer test:integration` runs the integration tests against the database of the Docker environment, so it starts the database. They apply the core migrations, as the setup flow does, and remove every other table and row they create. The test of the setup's database step also creates a database user with only data rights through `DB_ROOT_PASSWORD` and drops it afterwards. The GitHub Actions workflow installs PHP 8.5, validates Composer, installs the locked dependencies, checks formatting, runs PHPStan, and runs PHPUnit on pull requests.

The public root, the API, delivered content, the calendar feeds, and the sync of contacts and calendars use separate entry points at `public/index.php`, `public/api/index.php`, `public/content/index.php`, `public/feeds/index.php`, and `public/dav/index.php`. They read `public/kcms-paths.php`, which names the code and data directories (ADR 019), and hand the request to the application kernel in `backend/src/App/Composition`. In Docker, the PHP container writes this file on startup if it is missing; it points at the checkout and is not committed. Without it, the entry points answer `503`. The public feed of events is at [http://localhost:5173/feeds/events.ics](http://localhost:5173/feeds/events.ics). Routing rules live in `.htaccess`, which works within the controls available on shared hosting; the Apache virtual host in Docker only supplies the local document root and PHP-FPM handler.

Return to Vite development mode with `docker compose up --build`. Set `PHP_VERSION` in `.env` to select the local PHP image tag. The production package will contain PHP code and the built frontend assets; it will not require a Node.js process on the hosting provider.

## Performance Benchmark

Run the benchmark of ADR 045 before a release and when you change search or another operation with a budget:

```sh
docker compose run --rm php composer benchmark
```

It seeds an installation at the size of the oldest associations, with the sizes in `backend/tests/Benchmark/BenchmarkFixture.php`, in a database of its own that root creates through `DB_ROOT_PASSWORD` and drops afterwards, so the development database stays untouched. It then calls the main read operations in-process through the kernel, 30 times each after 3 warm-ups, and prints p50, p95, maximum, average queries, and database time per case. It fails when a p95 exceeds the budget of its operation. Timings depend on the machine, so compare runs on the same one. The benchmark is not part of `composer test`, `composer test:integration`, or CI.
