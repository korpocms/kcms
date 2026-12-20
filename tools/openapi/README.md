# OpenAPI Code Generator

Generates code from the first-party OpenAPI spec in `api/` as described in
[ADR 029](../../docs/architecture/adr/029_spec_first_api.md). It is
development tooling outside the backend and frontend module graphs:
application code never imports it, and it is never part of a release
package (ARCH-14). The generated code has no runtime dependency.

## Usage

From `frontend/`:

```sh
npm run api:generate   # bundle, generate PHP and TypeScript, write the files
npm run api:check      # the same in memory; fails if committed files differ
```

`api:generate` runs three steps, which can also run on their own:

1. `npm run api:bundle` bundles `api/openapi.yaml` and the feature files with
   Redocly CLI into `api/dist/openapi.json` (gitignored).
2. `php ../tools/openapi/bin/generate.php [--check]`, run through the PHP
   container, reads the bundled spec with `json_decode` and writes the PHP
   code and the TypeScript permission constants. It also writes one spec per
   feature and `targets.json` to `api/dist/features/` for the next step.
3. `npm run api:types [-- --check]` runs `openapi-typescript` on each
   feature spec and formats the result with Biome.

Commit the generated files with the spec change. Never edit them: each
starts with a header naming its source. A generated file whose source is
gone is removed by `api:generate` and reported by `api:check`. CI runs the
check in the `API generated code` workflow (ARCH-18).

## Feature Mapping

Each `api/features/<feature>.yaml` maps by name, in lower camel case, to
the PHP feature `backend/src/Features/<Feature>` and the TypeScript feature
`frontend/src/features/<feature-in-kebab-case>`. Generation fails if one of
them is missing. A feature without a frontend part is listed in
`features.json`:

```json
{ "backendOnly": ["system"] }
```

The list lives here and not in the spec file, because ADR 029 allows no
other vendor extension and bundling keeps only the parts of a feature file
that `api/openapi.yaml` references. `api/openapi.yaml` references every path
of a feature file, and its `<Feature>Permission` and `<Feature>ErrorCode`
schemas, so they are part of the bundle.

Operations belong to the feature named in their path,
`/v<n>/<feature>.<operation>`. A component schema used by two features fails
the generation: features never share code (ARCH-04).

## Generated Files

| Source | File |
| --- | --- |
| `<Feature>Permission`: string enum with `x-enum-varnames` and optional `x-kcms-visitor-grantable`, a list of permission names | `Features/<Feature>/Domain/PublicApi/<Feature>Permission.php`, a backed enum implementing `Kcms\Core\Security\PublicApi\Permission` with `isVisitorGrantable()` and `visitorGrantable()` |
| the same | `features/<feature>/domain/public-api/<feature>-permission.ts`, a const object, its union type, and `<feature>PermissionIsVisitorGrantable` |
| `<Feature>ErrorCode`: integer enum with `x-enum-varnames` | `Features/<Feature>/Domain/PublicApi/<Feature>ErrorCode.php`, an int-backed enum |
| every object schema reachable from a request or `200` response | `Features/<Feature>/Presentation/Api/Models/<Name>.php`, a readonly class that serializes to JSON |
| every object schema reachable from a request | `Features/<Feature>/Presentation/Api/Models/<Name>Hydrator.php` |
| the feature's paths | `features/<feature>/data-access/<feature>-api-types.ts`, types from `openapi-typescript` |

A referenced object schema is named after its component. An inline object is
named after its parent and property, for example `MemberDraftAddress`, or
after its operation: `NotesAddRequest` for `v1/members.notes.add` and
`NotesAddV2Response` for its version 2. Array items add `Item`.

## Hydrators

`<Name>Hydrator::hydrate(mixed $input)` takes the request body as
`json_decode($body, true)` returns it and returns the typed request. It
checks every keyword ADR 029 supports, collects all violations with their
JSON pointers, and throws `Kcms\Core\Http\PublicApi\RequestValidationFailed`
with the list for the `400` response (ADR 032). An optional property that is
absent becomes `null`; a nullable property cannot tell absent from `null`.
Integers must be JSON integers; `1.0` is rejected. `date` and `date-time`
values stay strings in their checked form.

## Tests

`backend/tests/Unit/Tools/OpenApi` generates code from the fixture spec in
`Fixtures/api` and compares it with the committed result in `Generated/`
and `Fixtures/frontend/`, which PHPStan and PHP-CS-Fixer check like other
test code. `HydratorTest` runs the generated hydrators. After a deliberate
change to the generator or the fixture spec, bundle the fixture spec as
`Fixtures/api/openapi.yaml` describes and regenerate the expected files:

```sh
docker compose run --rm --no-deps -e KCMS_UPDATE_OPENAPI_FIXTURES=1 php composer test
```
