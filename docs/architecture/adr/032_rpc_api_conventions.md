# ADR 032: RPC API Conventions

-   **Number:** 032
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [029_spec_first_api.md](./029_spec_first_api.md);
    [030_session_and_login.md](./030_session_and_login.md);
    [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md);
    [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md);
    [051_client_side_request_queue.md](./051_client_side_request_queue.md)

## Context

ADR 004 defines a JSON API under `/api/` for the React app and allowed
both resource-oriented and action endpoints. ADR 029 defines the API in
an OpenAPI spec but left open how versions are expressed. Before the
first operation is specified, the API needs one style for operation
names, methods, versions, and errors.

## Decision Drivers

-   One obvious way to add an operation.
-   Operations that read like function calls of a feature facade.
-   Incompatible changes without breaking plugins that still call the
    old operation.
-   Errors that clients can handle without parsing messages.
-   A simple cross-site request forgery rule (ADR 030).

## Considered Options

### Option 1: Resource-oriented REST

Resources in the path, HTTP methods for the operations.

**Advantages:**

-   Widely known; reads can be cached by HTTP.

**Disadvantages:**

-   Workflows such as accepting an application do not map cleanly to
    resources.
-   Identifiers spread across path, query, and body.

### Option 2: RPC over POST with versions per operation

Every operation is a `POST` to `/api/v<n>/<feature>.<operation>` with a
JSON body.

**Advantages:**

-   Operations map one to one to facade methods.
-   All input is in one typed JSON body.
-   Each operation evolves independently.

**Disadvantages:**

-   No HTTP caching of reads.
-   URLs in logs do not show which entity a call concerns.

## Decision

Adopt option 2.

### Operations

-   Every API operation is `POST /api/v<n>/<feature>.<operation>`, for
    example `POST /api/v1/members.get` or
    `POST /api/v1/access.applications.accept`.
-   The request is a JSON object, also when it is empty (`{}`). The
    successful response is a JSON object.
-   **Uploads:** an operation that the spec and its registration mark
    as an upload takes `multipart/form-data` instead: a part `meta` with
    the JSON object of its request and the files in parts of their own,
    `file` for a single file, such as `files.upload` (ADR 040), or
    `file0`, `file1`, and so on for several, such as the attachments of
    a circular (PRD 010). Every other operation refuses multipart bodies
    with `415`, and an upload refuses any other body with `415`, before
    its controller runs. A file larger than the host's limit answers
    `413`. The response stays a JSON object.
-   Feature and operation names are lower camel case, separated by dots.
-   Plugin operations are mounted under the plugin's ID as ADR 011
    defines: `POST /api/plugins/<plugin-id>/v<n>/<area>.<operation>`,
    where `<area>` is the plugin's own grouping, named like a feature.
    `plugins` is the only reserved segment, so plugin IDs cannot collide
    with versions or feature operations.
-   No other method is accepted under `/api/`. Other methods receive
    `405`.
-   The API never delivers files. Files are delivered through the
    separate GET entry `/content/` outside `/api/` (ADR 041).

### Versions

-   Each operation has its own version. Every operation starts at `v1`.
    Plugins version their operations independently of core.
-   A compatible change, such as a new optional request field or a new
    response field, keeps the version.
-   An incompatible change adds the next version of that operation, for
    example `v2/members.get`, next to the existing one. Other operations
    keep their versions.
-   An old version is marked `deprecated` in the spec and removed once
    neither the first-party frontend nor a supported plugin contract
    (ADR 011) uses it.

### Errors

HTTP status codes describe technical outcomes:

| Status | Meaning |
| --- | --- |
| `400` | The body is not valid JSON or does not match the request schema. |
| `401` | The operation needs a session and there is none. |
| `403` | The principal lacks the permission for the operation (ADR 027) or the `Origin` check fails (ADR 030). A record the caller may not see answers like a missing one instead (ADR 039). |
| `404` | The operation or its version does not exist. |
| `405` | The method is not `POST`. |
| `413` | The body is too large. |
| `415` | The body is multipart for an operation that is not an upload, or not multipart for an upload. |
| `422` | A business error; see below. |
| `429` | The request is throttled. |
| `500` | An unexpected error. |
| `503` | The installation is in maintenance, for example during an update. |

Every error response has a JSON body in the problem details format of
RFC 9457 (`application/problem+json`) with `type`, `title`, `status`,
and `detail`. Two extensions are added:

-   **`code`:** an integer, present only for business errors (`422`). It
    names a case a client handles specially, for example "application
    already reviewed". Codes are defined once per feature in the spec, so
    several operations can share a case, and each operation lists the
    codes it can return. They are generated into a PHP enum per feature
    in `Presentation/Api/Models` and a TypeScript union per operation
    (ADR 029). The codes are wire format: the domain returns its own
    failure types, for example an enum of reasons (ADR 037), and the
    feature's controllers map them to codes. Plugins define
    their codes in their own spec, scoped by plugin like their
    operations.
-   **`errors`:** for `400`, a list of invalid request fields with their
    JSON pointers. A business error (`422`) about the content of an
    uploaded file may carry it too, with a pointer below the file's part,
    such as `/file/organizations/12/colours/stripes`, so the client can
    show where the file is wrong.

Messages in `title` and `detail` are for people and never parsed by
clients.

An error response may carry the header `X-Is-Retryable: true`. It
promises that the request changed nothing, so sending it again is safe;
a response without that certainty never carries it. The first-party
client already understands the header (ADR 051); the backend will send it
later.

### Spec

-   Each operation version is one path in the OpenAPI spec (ADR 029),
    with only a `post` operation, a request body schema, a response
    schema, and its business error codes.
-   The `operationId` is the path without the leading slash, for example
    `v1/members.get`.
-   The architecture rule `OperationsFollowRpcConventions` (ARCH-18)
    checks the bundled spec and rejects paths other than
    `/v<n>/<feature>.<operation>`, operations other than `post`, and
    an `operationId` other than the path without its leading slash.
    Plugin paths are rejected as well, because plugin operations are
    documented in the plugin's own spec (ADR 029).

## Rationale

Operations as function calls match the facades (ADR 026), and a single
JSON body keeps requests typed end to end through the generated types.
Versioning per operation lets one operation change incompatibly without
a new version of the whole API, and keeps old versions available for
plugins while the first-party frontend moves on in the same release.

Status codes for technical outcomes keep monitoring, logs, and the
browser's network view meaningful and tell the client which requests are
worth sending again (ADR 051). Business cases need finer distinctions than status codes
offer, so they get an integer code defined in the spec. Problem details
are a standard shape, so no own error envelope is needed.

Because every API call is a `POST`, the `Origin` check of ADR 030
applies to every operation without exceptions. HTTP caching of reads
is not needed: the SPA caches in the client, and public pages are
rendered by PHP without the API.

## Consequences

### Positive Consequences

-   One pattern for every operation, checked by an architecture rule.
-   Incompatible changes stay local to one operation.
-   Business errors are typed in both runtimes.

### Negative Consequences / Trade-offs

-   Reads are not cacheable by HTTP or proxies.
-   Old operation versions must be kept until no plugin uses them.
-   Request logs must record the operation; identifiers are only in the
    body.

### Neutral Consequences

-   Files need their own GET entry outside the API (ADR 041).
-   Uploads are the only requests that are not JSON.

## Implementation Notes

-   The API front controller maps the path to the operation's entry in
    the owning feature's `Presentation/Api/` (ADR 026), one handler per
    operation version.
-   Request logs record the operation and status, and the body only when
    it holds no personal data.

## Security Considerations

-   Every operation checks its permission in the facade (ADR 027),
    regardless of version. An old version must not skip checks that a
    newer version has.
-   Problem details never contain stack traces, SQL, or internal paths.
-   Throttled operations such as login answer `429` without revealing
    whether an account exists (ADR 030).

## Open Questions

-   [x] How are plugin operations named so that they cannot collide with
    feature names? Under `/api/plugins/<plugin-id>/`, as ADR 011
    already defines, followed by the version.
-   [x] Are business error codes unique per operation only, or per
    feature, so that several operations can share a case? Per feature;
    each operation lists the codes it can return.

## References

-   [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
-   004_api_and_backend_for_frontend.md
-   029_spec_first_api.md
-   030_session_and_login.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-30              Let a business error    Project stakeholders
                          about an uploaded file
                          point into the file
                          with `errors`
  2026-12-29              Name what the client    Project stakeholders
                          uses status codes for
  2026-12-29              Mark errors that are    Project stakeholders
                          safe to send again with
                          `X-Is-Retryable` (ADR
                          051)
  2026-12-22              Send several files in   Project stakeholders
                          one upload as parts
                          `file0`, `file1`, and so
                          on (PRD 010)
  2026-12-22              Accept                  Project stakeholders
                          `multipart/form-data`
                          for operations marked
                          as uploads; deliver
                          files through
                          /content/ (ADR 041);
                          answer a body of the
                          wrong type with `415`
  2026-12-22              Answer hidden records   Project stakeholders
                          like missing ones (ADR
                          039)
  2026-12-21              The domain returns its  Project stakeholders
                          failure types instead
                          of throwing them (ADR
                          037)
  2026-12-21              Generate error codes    Project stakeholders
                          into the API models;
                          the domain keeps its
                          own failure types
  2026-12-20              Check operation IDs     Project stakeholders
                          against their paths
  2026-12-20              Check the conventions   Project stakeholders
                          with an architecture
                          rule
  2026-12-20              Define error codes per  Project stakeholders
                          feature
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
