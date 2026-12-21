# ADR 029: Spec-First API with OpenAPI

-   **Number:** 029
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [026_source_layout.md](./026_source_layout.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md)

## Context

The React frontend and the PHP backend communicate through a JSON API
(ADR 004). Request and response shapes, and the permission names of
ADR 027, exist in both runtimes. Maintained by hand, the two copies
drift apart, and a mismatch shows up only at runtime.

Generating one side from the other would make one runtime's code the
contract. The contract should instead be a document of its own that both
runtimes are derived from and checked against.

## Decision Drivers

-   One source of truth for everything that crosses the API boundary.
-   Typed code in both runtimes: PHPStan level 10 and strict TypeScript.
-   Drift between contract and code fails CI, not production.
-   Neither build requires the other runtime.
-   No new runtime dependencies in releases, and HTTP stays in the core
    networking modules (ARCH-12).

## Considered Options

### Option 1: Code-first, PHP as source

Generate TypeScript from PHP classes and enums.

**Advantages:**

-   No separate document to maintain.

**Disadvantages:**

-   The contract is an implementation detail of one runtime.
-   The frontend build or its tooling depends on PHP.

### Option 2: Spec-first with OpenAPI

Describe the API in OpenAPI and generate code for both runtimes from it.

**Advantages:**

-   A runtime-neutral contract that also documents the API.
-   Both runtimes are generated from and tested against the same document.

**Disadvantages:**

-   Generators and a test helper to maintain.
-   Every API change starts in the spec.

### Option 3: Permission catalog only

Keep a catalog file for permission names and leave the rest of the API
untyped across the boundary.

**Advantages:**

-   Small scope.

**Disadvantages:**

-   Request and response shapes still drift.

## Decision

Adopt option 2.

### Spec

-   The spec lives next to the PHP code that implements it. The backend
    owns the contract; the frontend receives generated types only and
    never reads the spec files:

```text
backend/src/
├── App/Presentation/openapi.yaml           info, servers, default security
├── Core/Http/PublicApi/openapi.yaml        shared components such as errors
└── Features/<Feature>/
    ├── Domain/permissions.yaml             permission catalog of one feature
    └── Presentation/Api/openapi.yaml       paths, schemas, error codes, and
                                            security schemes of one feature
```

-   The spec describes HTTP only. Permissions are a domain concept: the
    facades enforce them (ADR 027), so each feature defines them in a
    permission catalog in its domain, and both runtimes are generated
    from it like from the spec.
-   The root of the spec is composed, never written by hand: the App
    header plus a reference to every feature path, `<Feature>ErrorCode`
    schema, and security scheme. Composition
    fails if two features define the same path or component. The
    composed root, the bundle, the per-feature specs, and the permission
    catalogs compiled to JSON are build output in `tools/openapi/dist/`
    and are not committed.
-   The spec files are development sources. They are not part of a
    release package.

-   The spec uses OpenAPI 3.1, whose schemas are standard JSON Schema
    (draft 2020-12).
-   One file per feature, inside the feature, keeps the feature boundary
    visible: a feature's code and its contract are added, renamed, and
    removed together. The files are bundled into one document for tools.
-   The spec covers all first-party endpoints under `/api/`. Plugin
    endpoints under `/api/plugins/<plugin-id>/` are out of scope; plugins
    document their own API. Following the same rule, a plugin's spec
    lives in the plugin package next to the code that implements it.

### Workflow

-   Every API change starts in the spec.
-   Generated code is committed and marked as generated. It is never
    edited by hand. A CI check regenerates it and fails if the result
    differs from the committed files.

### Generated code

| Target | Generated from | Location |
| --- | --- | --- |
| PHP request and response models, readonly classes | endpoint schemas | `Features/<Feature>/Presentation/Api/Models/` |
| PHP request hydrators that validate input | request schemas | next to the request models |
| PHP business error code enums | error code schemas | `Features/<Feature>/Presentation/Api/Models/` |
| PHP permission enums implementing `Permission` | permission catalog | `Features/<Feature>/Domain/PublicApi/` |
| TypeScript request and response types | endpoint schemas | `features/<feature>/data-access/` |
| TypeScript permission constants and union types | permission catalog | `features/<feature>/domain/public-api/` |

Everything generated from the spec lands in `Presentation/Api/Models`,
because the spec describes the HTTP layer. Only the permission enum, which
the domain enforces, lands in `Domain/PublicApi`.

-   **Permissions:** each feature with permissions has a catalog
    `Features/<Feature>/Domain/permissions.yaml` that maps case names to
    permission names. Permissions held by every principal set
    `alwaysGranted: true` (ADR 027, ADR 030); the mark is generated into
    both runtimes. The generator rejects names without the feature
    prefix, duplicate names, and unknown keys. The current user's
    permissions in API responses are typed as first-party names or
    opaque plugin names (ADR 027).
-   **Request validation:** every request is validated at runtime by
    its generated hydrator, which checks the validation keywords listed
    under supported keywords, collects all violations with their JSON
    pointers for the `400` response (ADR 032), and returns a typed,
    readonly request object. Controllers never see raw arrays. The
    hydrators are plain PHP without a runtime dependency.
-   **Supported keywords:** the generator implements only the JSON
    Schema keywords the hydrators need. The architecture rule
    `OperationsFollowRpcConventions` (ARCH-18) rejects every other
    keyword in the spec. Adding a keyword needs a change to this ADR and
    support in the generator.
    -   **Validation:** `type` (a single type, or `[<type>, "null"]` for
        a nullable value), `properties`, `required`,
        `additionalProperties` (only `false`), `items`, `enum`,
        `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`,
        `exclusiveMinimum`, `exclusiveMaximum`, `minItems`, `maxItems`,
        and `format` with one of `date`, `date-time`, or `email`.
    -   **References:** `$ref`, only to `#/components/schemas/<name>`.
    -   **Annotations:** `title`, `description`, `deprecated`, and
        `examples`. Hydrators ignore them.
    -   **Not supported for now:** `oneOf`, `anyOf`, `allOf`, `not`,
        `const`, `uniqueItems`, `default`, and every keyword not listed
        above.
-   **Vendor extensions:** only the extensions this ADR defines are
    allowed, and the same rule rejects any other `x-` key:
    -   `x-enum-varnames`: the case names of an enum, for business error
        codes.
-   **Strict objects:** every object schema sets
    `additionalProperties: false`, enforced by the same rule. Requests with
    unknown fields are rejected, and the response checks in tests catch
    undocumented fields, such as data that should never leave the
    server. Clients still ignore fields they do not know.
-   **Business error codes:** each feature's spec file defines one schema
    named `<Feature>ErrorCode`, an integer enum with `x-enum-varnames`.
    Each operation lists the codes it can return; the TypeScript types
    narrow the code per operation (ADR 032). The codes are wire format:
    the domain throws its own failure types, and the controllers map them
    to codes.
-   **Feature mapping:** a feature's spec file belongs to the PHP feature
    it lives in and maps by name to the TypeScript feature. Generation
    fails if the TypeScript feature is missing, unless the feature is
    marked as backend-only.
    *(Proposed overnight, pending review:)* the mark is the list
    `backendOnly` in `tools/openapi/features.json`, not the spec file:
    bundling keeps only the referenced parts of a feature file, and a
    marker in the spec would need a new vendor extension.
-   **No generated API client:** TypeScript receives types only.
    `data-access` adapters send requests through the core `network`
    module.

### Tools

-   **Bundling and linting:** Redocly CLI, as a development dependency
    run through npm scripts, with its recommended ruleset. Its usage
    telemetry and update check are switched off. Project conventions
    are not Redocly rules: the architecture rule
    `OperationsFollowRpcConventions` checks the bundled spec.
-   **TypeScript types:** `openapi-typescript`, which generates types
    without runtime code.
-   **PHP code and TypeScript permission constants:** a generator of our
    own in `tools/openapi/`. It reads the bundled spec and the compiled
    permission catalogs and writes models, hydrators, and enums that
    follow our conventions and pass PHPStan level 10. It reads the bundled JSON with `json_decode` and follows
    internal `#/components/schemas/` references itself, because the
    referenced names become class names. The generated
    code has no runtime dependency.
-   **Response validation in tests:** `opis/json-schema` with a test
    helper of our own. The helper finds the operation in the bundled spec
    by method and path, checks status code and content type against the
    documented responses, and validates the body against the response
    schema. PHP integration tests run every API response through it.

All of these are development and CI tools. None of them ships in a
release.

## Rationale

A separate spec keeps the contract independent of either runtime's code
and lets both be checked against it. It lives with the backend because
the backend provides the API and enforces it: permissions, error codes,
and request validation are PHP concerns, and the frontend is one of its
clients. The frontend still never depends on PHP: it reads generated
types, and its tooling reads the composed spec with Node only. OpenAPI is the established format for
HTTP APIs, and version 3.1 uses standard JSON Schema, which keeps our
generators and the validator simple.

Off-the-shelf PHP generators produce code in their own style and, in the
case of Jane, require a serializer runtime in every release. Generated
API clients would bypass the core networking module. Our own PHP
generator and a types-only TypeScript generator avoid both.

`league/openapi-psr7-validator` supports only OpenAPI 3.0 and depends on
a parser that is no longer released, so response validation uses a JSON
Schema validator and a small helper instead.

## Consequences

### Positive Consequences

-   Frontend and backend cannot disagree on shapes or permission names
    without CI failing.
-   The API is documented as part of development.
-   Permission names are typed in both runtimes from one source.

### Negative Consequences / Trade-offs

-   Two generators and a test helper are project code to maintain.
-   Contributors edit YAML before code for every API change.
-   Validating incoming requests against the spec at runtime is not part
    of this decision.

### Neutral Consequences

-   The bundled spec can later be served as API documentation.
-   A frontend contributor who needs an API change edits a spec file in
    `backend/src/`.

## Implementation Notes

-   Provide one command that bundles, lints, and regenerates, and one
    that checks generated files are current, for local use and CI.
    *(Proposed overnight, pending review:)* `npm run api:generate` and
    `npm run api:check` in `frontend/` compose and bundle the spec, run
    the PHP generator, and run `openapi-typescript`; linting stays
    `npm run api:lint`. `npm run api:compose` writes the composed root
    to `tools/openapi/dist/openapi.yaml` and the permission catalogs as
    JSON to `tools/openapi/dist/permissions.json`, because the PHP
    generator reads JSON only. The PHP generator also writes one spec per
    feature for `openapi-typescript`, so the feature mapping exists only
    in the PHP generator ([tools/openapi](../../../tools/openapi/README.md)).
-   Generated files carry a header naming their source and the command
    that produces them.
-   The PHP generator runs in the PHP container; the TypeScript generator
    and Redocly CLI run through npm.

## Security Considerations

-   The spec documents the API surface; it does not replace server-side
    authorization (ADR 004, ADR 027). Every endpoint still checks its
    permission in the facade.
-   Response validation in tests also catches responses that expose more
    fields than documented, if schemas disallow additional properties.

## Open Questions

-   [x] Should incoming requests be validated against the spec at runtime,
    given the cost on shared hosting? Yes, by generated hydrators without
    a runtime dependency.
-   [x] Should response schemas disallow additional properties by
    default? Yes, for requests and responses, enforced by an
    architecture rule.
-   [x] Does the PHP generator read the spec with a parser library such
    as `devizzent/cebe-php-openapi`, or with plain JSON decoding of the
    bundled spec? Plain `json_decode`, with a small resolver for internal
    references, so schema names stay available as class names.
-   [x] How are API versions expressed in the spec (ADR 004)? As one
    path per operation version, `/api/v<n>/<feature>.<operation>`
    (ADR 032).

## References

-   [OpenAPI Specification 3.1](https://spec.openapis.org/oas/v3.1.0)
-   [Redocly CLI](https://redocly.com/docs/cli)
-   [openapi-typescript](https://openapi-ts.dev)
-   [opis/json-schema](https://opis.io/json-schema)
-   [thephpleague/openapi-psr7-validator](https://github.com/thephpleague/openapi-psr7-validator)
-   004_api_and_backend_for_frontend.md
-   027_identity_and_permissions.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-22              Replace the visitor     Project stakeholders
                          mark with the
                          always-granted mark
  2026-12-21              Move permissions into a Project stakeholders
                          catalog in the feature
                          domain; generate error
                          codes into the API
                          models
  2026-12-21              Move the spec from      Project stakeholders
                          `api/` into the backend
                          modules that implement
                          it; compose the root
  2026-12-21              Define the backend-only Project stakeholders
                          mark, the visitor mark,
                          and the generation
                          commands (proposed
                          overnight, pending
                          review)
  2026-12-20              List the supported      Project stakeholders
                          schema keywords and
                          vendor extensions
  2026-12-20              Validate requests with  Project stakeholders
                          generated hydrators;
                          strict objects; error
                          codes per feature;
                          read the spec with
                          json_decode
  2026-12-20              Express versions per    Project stakeholders
                          operation (ADR 032)
  2026-12-20              Mark permissions        Project stakeholders
                          grantable to visitors
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
