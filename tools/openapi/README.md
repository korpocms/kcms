# OpenAPI Code Generator

Generates code from the first-party OpenAPI spec as described in
[ADR 029](../../docs/architecture/adr/029_spec_first_api.md). The spec lives
next to the PHP code that implements it:

```text
backend/src/App/Presentation/openapi.yaml                       info, servers, default security
backend/src/Core/Http/PublicApi/openapi.yaml                    ProblemDetails
backend/src/Features/<Feature>/Presentation/Api/openapi.yaml    one feature
```

Permissions are not part of the spec: each feature lists them in its
permission catalog `backend/src/Features/<Feature>/Domain/permissions.yaml`
(ADR 027):

```yaml
SubmitApplication:              # the case name in PHP and TypeScript
  name: access.applications.submit
  alwaysGranted: true           # optional; every principal holds it (ADR 027)
ManageApplications:
  name: access.applications.manage
  implies: [ViewApplications]   # optional; cases of this catalog it includes
```

The generator is development tooling outside the backend and frontend
module graphs:
application code never imports it, and it is never part of a release
package (ARCH-14). The generated code has no runtime dependency.

## Usage

From `frontend/`:

```sh
npm run api:generate   # compose, bundle, generate PHP and TypeScript, write the files
npm run api:check      # the same in memory; fails if committed files differ
```

`api:generate` runs three steps, which can also run on their own:

1. `npm run api:bundle` runs `npm run api:compose`, which writes the root
   `dist/openapi.yaml` from the App header and a reference to every feature
   path, `<Feature>ErrorCode` schema, and security scheme, and the
   permission catalogs as `dist/permissions.json`. It then bundles that
   root with Redocly CLI into `dist/openapi.json`. `dist/` is gitignored.
2. `php ../tools/openapi/bin/generate.php [--check]`, run through the PHP
   container, reads the bundled spec and the permission catalogs with
   `json_decode` and writes the PHP code and the TypeScript permission
   constants. It also writes one spec per
   feature and `targets.json` to `dist/features/` for the next step.
3. `npm run api:types [-- --check]` runs `openapi-typescript` on each
   feature spec and formats the result with Biome.

Commit the generated files with the spec change. Never edit them: each
starts with a header naming its source. A generated file whose source is
gone is removed by `api:generate` and reported by `api:check`. CI runs the
check in the `API generated code` workflow (ARCH-18).

## Feature Mapping

Each feature spec and permission catalog belongs to the PHP feature it lives
in and maps by name, in lower camel case, to the TypeScript feature
`frontend/src/features/<feature-in-kebab-case>`. Generation fails if the
TypeScript feature is missing. A feature without a frontend part is listed
in `features.json`:

```json
{ "backendOnly": ["<feature>"] }
```

The list lives here and not in the spec file, because ADR 029 allows no
other vendor extension and bundling keeps only the parts of a feature file
that the composed root references.

Operations belong to the feature named in their path,
`/v<n>/<feature>.<operation>`. A component schema used by two features fails
the generation: features never share code (ARCH-04).

## Generated Files

| Source | File |
| --- | --- |
| `Domain/permissions.yaml`: case names, permission names, and `alwaysGranted` | `Features/<Feature>/Domain/PublicApi/<Feature>Permission.php`, a backed enum implementing `Kcms\Core\Security\PublicApi\Permission` with `isAlwaysGranted()` and `alwaysGranted()` |
| the same | `features/<feature>/domain/public-api/<feature>-permission.ts`, a const object, its union type, and `<feature>PermissionIsAlwaysGranted` |
| `<Feature>ErrorCode`: integer enum with `x-enum-varnames` | `Features/<Feature>/Presentation/Api/Models/<Feature>ErrorCode.php`, an int-backed enum; the domain throws its own failure types, which controllers map to it (ADR 032) |
| every object schema reachable from a request or `200` response | `Features/<Feature>/Presentation/Api/Models/<Name>.php`, a readonly class that serializes to JSON |
| every object schema reachable from a request | `Features/<Feature>/Presentation/Api/Models/<Name>Hydrator.php` and its failure `Hydrate<Name>Failure.php` |
| the feature's paths | `features/<feature>/data-access/<feature>-api-types.ts`, types from `openapi-typescript` |

An upload (ADR 032) declares `multipart/form-data` instead of
`application/json`, with an object schema of exactly two properties: `meta`,
the JSON part, and `file`, the bytes as `type: string`. The generator treats
`meta` as the request: its hydrator reads the part that
`Request::multipartJson('meta')` returns, and the controller reads the file
with `Request::uploadedFile('file')`.

A referenced object schema is named after its component. An inline object is
named after its parent and property, for example `MemberDraftAddress`, or
after its operation: `NotesAddRequest` for `v1/members.notes.add` and
`NotesAddV2Response` for its version 2. Array items add `Item`.

## Hydrators

`<Name>Hydrator::hydrate(mixed $input)` takes the request body as
`json_decode($body, true)` returns it and returns the typed request. It
checks every keyword ADR 029 supports, collects all violations with their
JSON pointers, and returns them as `Hydrate<Name>Failure`, a failure
(ADR 037) that the controller answers with the `400` response (ADR 032),
`Problem::fromViolations()`. An optional property that is
absent becomes `null`; a nullable property cannot tell absent from `null`.
Integers must be JSON integers; `1.0` is rejected. `date` and `date-time`
values stay strings in their checked form.

## Tests

`backend/tests/Unit/Tools/OpenApi` generates code from the fixture root in
`Fixtures/api`, the feature specs in
`Generated/<Feature>/Presentation/Api/openapi.yaml`, and the permission
catalog in `Generated/Members/Domain/permissions.yaml`, and compares it with
the committed result in `Generated/` and `Fixtures/frontend/`, which PHPStan
and PHP-CS-Fixer check like other test code. `HydratorTest` runs the
generated hydrators. After a deliberate change to the generator or the
fixtures, bundle the fixture spec as `Fixtures/api/openapi.yaml` describes,
update `Fixtures/api/dist/permissions.json` to match the catalog, and
regenerate the expected files:

```sh
docker compose run --rm --no-deps -e KCMS_UPDATE_OPENAPI_FIXTURES=1 php composer test
```
