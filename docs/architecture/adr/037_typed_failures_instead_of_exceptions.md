# ADR 037: Typed Failures Instead of Exceptions

-   **Number:** 037
-   **Status:** Proposed
-   **Date:** 2026-12-21
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [009_plugin_architecture.md](./009_plugin_architecture.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md);
    [026_source_layout.md](./026_source_layout.md);
    [029_spec_first_api.md](./029_spec_first_api.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [033_scheduled_work.md](./033_scheduled_work.md);
    [035_logging.md](./035_logging.md);
    [051_client_side_request_queue.md](./051_client_side_request_queue.md)

## Context

The backend reports errors through exceptions. `backend/src` contains
227 `throw` statements, 51 `catch` blocks, and 18 exception classes.
This has three effects:

-   **Hidden failure paths:** a signature does not show how a function
    can fail. Callers learn it from the implementation or not at all,
    and a new failure case does not make any caller fail to compile or
    analyse.
-   **Infrastructure failures become 500s:** an unreachable database, a
    full disk, or a failed HTTP request escapes as an exception up to
    the front controller, although a caller could often react, for
    example with a retry, a fallback, or a clear message.
-   **No exhaustiveness:** nothing checks that a caller handles every
    case, and catch blocks drift from what is actually thrown.

The frontend has the same pattern: the RPC client of the core `network`
module rejects on every failure, and gateways rethrow.

The plugin system was removed on 2026-12-21 before this change
(ADR 009). Plugin code is therefore out of scope here.

## Decision Drivers

-   Every failure a caller can react to is visible in the signature.
-   Static analysis checks that callers handle every case.
-   Failures carry typed data, not text that has to be parsed.
-   Bugs still crash loudly and end in one place.
-   Works with PHP 8.5 and PHPStan level 10 without a framework.

## Considered Options

### Option 1: Exceptions everywhere with checked `@throws`

Keep exceptions and make PHPStan's checked exceptions demand `@throws`
for every exception a function can throw.

**Advantages:**

-   Little change to existing code.
-   Failure paths appear in PHPDoc.

**Disadvantages:**

-   `@throws` is documentation that PHPStan checks, not part of the
    type; `match` cannot check that every exception is handled.
-   Exceptions cross every layer unless each layer catches and
    rethrows, which is the mapping code of option 3 with weaker checks.

### Option 2: A generic `Result<T, E>` class

A wrapper class with `ok()` and `fail()` constructors and accessors.

**Advantages:**

-   Familiar from Rust and Kotlin.

**Disadvantages:**

-   PHP has no generics; `T` and `E` exist only in PHPDoc templates.
-   Every call site unwraps, and exhaustiveness of `E` still needs
    union types underneath.

### Option 3: Union return types with sealed failure types

A function returns `Success|XFailure`. Failures are enums and
`final readonly` classes behind a sealed interface.

**Advantages:**

-   Union types are native PHP; PHPStan checks `match` over them for
    exhaustiveness and enforces `@phpstan-sealed`.
-   No wrapper to unwrap; success values stay plain types.

**Disadvantages:**

-   Many small types and explicit mapping in every layer.

### Option 4: Catch `\Throwable` at layer boundaries

Keep exceptions and convert them to error responses at each layer.

**Advantages:**

-   Little code.

**Disadvantages:**

-   Also catches bugs and treats them as expected failures.
-   Failure paths stay invisible in signatures.

## Decision

Adopt option 3.

### Failures and unrecoverable errors

-   **Exceptions only for bugs:** a `throw` is used only for truly
    unrecoverable errors. Everything a higher level could react to is
    returned as a typed failure, including infrastructure failures such
    as an unreachable database, a full disk, or a failed HTTP request.
-   **All the way up:** repositories return for example
    `Account|FindAccountFailure`, and every layer maps the failures from
    below into its own failures. Core modules never throw for
    recoverable errors either.
-   **Definition of unrecoverable:** an error is unrecoverable only if
    a bug in KCMS's own code can cause it: a broken internal invariant,
    an unreachable branch, or wrong wiring in the composition root. It
    is never caused by input, stored data, configuration, the
    environment, or time. The test is: could a correct program reach
    this? Then it is a failure.
-   **Examples:** a corrupt configuration or release file is a failure.
    `random_bytes()` failing with `RandomException` depends on the
    environment and is a failure. An enum read from stored data uses
    `tryFrom()` and returns a failure instead of calling `from()`.

### Core types

-   `Kcms\Core\Result\PublicApi\Unrecoverable` extends `\Error`, not
    `\Exception`, with the constructor
    `(string $invariant, ?\Throwable $previous = null)`. Every `throw`
    in KCMS code throws `Unrecoverable` or a subclass.
-   `Kcms\Core\Result\PublicApi\Failure` is a marker interface. Every
    error enum, error class, and sealed error interface implements or
    extends it.

### Shape of failures

-   A function's failure is one of:
    -   a plain enum with data-less cases only;
    -   a sealed interface
        `/** @phpstan-sealed A|B */ interface XFailure extends Failure`
        whose variants are one enum for the data-less cases and
        `final readonly` classes for the cases with data;
    -   a single `final readonly` class that implements `Failure`.
-   PHPStan enforces the seal: other classes may not implement the
    interface.
-   Failures carry no free text such as `string $message`. The reason is
    an enum case or typed data; human text is produced only at the
    presentation or log boundary.
-   Failures never nest: no failure holds another failure as its
    cause. When a caller needs more detail about an error, the detail
    is lifted into a specific case of the caller's own failure, such as
    an enum case or a field of a variant class. Otherwise the detailed
    failure is logged where it happens, and the caller receives a
    coarser failure of its own. A generic seam such as a scheduled job
    therefore logs its detailed failure itself and returns a data-less
    failure (ADR 033).
-   Failures are logged by passing them in the context
    (`['failure' => $failure]`). Core `Logging` turns them into
    structured data: type, and case or fields (ADR 035).

### Return types

-   Allowed return shapes:
    -   a single type;
    -   `Success|XFailure`;
    -   `?XFailure` for operations with nothing to return, where `null`
        means success.
-   No other unions in return types. For example, `?User|FindUserFailure`
    is not allowed; use a success type such as `UserLookup`.
-   Every function whose return type contains a failure carries
    `#[\NoDiscard]` (PHP 8.5). A `(void)` cast of such a call is not
    allowed outside tests.

### One failure per function

-   Each failure type belongs to exactly one public or protected
    function. Overriding and implementing methods count as the same
    function. A variant belongs to at most one sealed failure
    interface.
-   Private methods are exempt: they may return the failure type, or a
    variant of it, of the public or protected method of their class
    that they serve.
-   Naming: `<Function>Failure` in the namespace of the declaring class,
    for example `login()` returns `LoginFailure`. A name of the form
    `Find<Thing>Failure` for `findByEmail()` is acceptable. Generated
    request hydrators return `Hydrate<Model>Failure`. Variant names
    describe the case, such as the enum `LoginRefused` or the class
    `LoginThrottled`.

### Value objects

-   A value object whose construction can reject input has a `private`
    constructor and a `static parse(...): X|ParseXFailure` method.
-   A public constructor that throws on input is not allowed. This is a
    style and review rule: statically, a check for a bug cannot be told
    apart from input validation.

### PHP and vendor exceptions

-   Exceptions of PHP and of libraries, such as PDO, Doctrine DBAL and
    ORM, `JsonException`, `DateMalformedStringException`,
    `RandomException`, curl, and `ZipArchive`, are caught directly at
    the call site, in the wrapper KCMS owns, by their specific type, and
    converted into failures.
-   A vendor exception that a correct program cannot reach, such as a
    `JsonException` from encoding a list of integers that KCMS built
    itself, is caught and rethrown as `Unrecoverable` with the original
    as `previous`. Where PHPStan proves that a call cannot throw, there
    is no catch at all.
-   `\Throwable`, `\Exception`, `\Error`, `Unrecoverable`, and KCMS's
    own types are caught only in the crash handler `Kernel::guard` in
    `App/Composition`. It logs the error and answers with a `500`
    problem without details (ADR 032), for public pages too until they
    have an error page of their own, and exit code 1 for cron runs
    (ADR 033).
-   Cleanup when a bug unwinds, such as rolling back an update
    (ADR 017), uses `try`/`finally` without `catch`.

### PSR-3 deviation

Core `Logging` implements `Psr\Log\LoggerInterface` (ADR 035). PSR-3
demands `Psr\Log\InvalidArgumentException` for an invalid log level.
KCMS deliberately deviates: an invalid level is a bug of the caller and
throws `Unrecoverable`.

### Exhaustive handling

-   Handle a sealed failure with `match (true)` and one `instanceof` arm
    per variant; the enum counts as one variant. PHPStan checks this for
    exhaustiveness. Then handle the enum with `match ($failure)` over
    its cases, which PHPStan checks as well.
-   Never mix `instanceof` arms and `=== Enum::Case` arms in one
    `match (true)`. PHPStan can then report a false "does not handle
    remaining value: true".

### Enforcement

The PHP rules are switched on since the migration of the backend is
complete. The [architecture enforcement matrix](../architecture-enforcement.md)
lists them as ARCH-31 to ARCH-37.

-   **PHPStan checked exceptions (ARCH-33):** every exception is checked
    except `Unrecoverable` and `\Error`, with
    `missingCheckedExceptionInThrows` and `tooWideThrowType` enabled.
    `implicitThrows` keeps its default: libraries declare too few
    exceptions for PHPStan to judge which catches are dead.
-   **No `@throws` in KCMS code (ARCH-33).** Together with checked
    exceptions this forces every declared vendor exception to be caught
    in the function that triggers it.
-   **No ORM stubs:** phpstan-doctrine already stubs
    `EntityManagerInterface`, and a second stub of the same interface is
    rejected as a duplicate declaration. `flush()` and `getReference()`
    are reported through phpstan-doctrine's stubs, `persist()`,
    `remove()`, and `find()` are not. All ORM calls run in closures that
    the `DoctrineWork` classes catch, and PHPStan does not check closures
    for escaping exceptions, so stubs would add nothing there.
-   **Custom rules:**
    -   `throw` only `Unrecoverable` or a subclass (ARCH-31);
    -   `catch` only PHP and vendor exception types, except in
        `Kernel::guard` (ARCH-32);
    -   no `@throws` (ARCH-33);
    -   only the allowed return shapes (ARCH-34);
    -   failure classes are `final readonly`, interfaces that extend
        `Failure` are sealed, and failures have no string `message`,
        `detail`, `details`, or `reason` properties and nest no failure
        (ARCH-35);
    -   `#[\NoDiscard]` on failure-returning functions, and no `(void)`
        outside tests (ARCH-36);
    -   one failure type per function (ARCH-37).
-   **Scope:** `backend/src`, `backend/bin`, `backend/bootstrap.php`,
    `backend/migrations`, and `public/`. In `frontend/src`, the
    TypeScript rule ARCH-40 keeps TanStack Query inside `core/query`;
    what else [Frontend](#frontend) asks for is checked in reviews.
-   **Not covered:** tests, which may throw, catch, and use `(void)`
    freely, and `tools/`.

### Text in failures that reaches the wire

Three failures carry text on purpose. Each text is shown to people as
it is and never parsed:

-   **Database driver messages** in the setup's connection failures
    (`serverMessage`). Only the driver knows why a connection or a
    schema step failed, and the claimant needs that reason without
    access to the server log. A mapping of driver codes to cases would
    always lag behind.
-   **Rejection texts of member fields** (`MemberField::$malformedDetail`
    and `$takenDetail`). The feature that adds a field declares them as
    constants next to its label and hint; the failure itself carries a
    typed reason.
-   **Validation details of request bodies** (`RequestViolation::$detail`).
    The generated hydrators write them from a fixed set, they stay in
    the presentation layer, and ADR 032 defines them as wire format.

No other failure carries text.

### Known gaps in the enforcement

The rules catch the common mistakes, not every one. These gaps are
known and accepted for now; review catches them instead:

-   PHPStan does not analyse closures for escaping exceptions, so a
    vendor exception thrown inside a closure, such as the ORM work in
    `DoctrineWork`, is not reported.
-   ARCH-32 allows catching subtypes of `\Error`.
-   ARCH-35 checks only the property names `message`, `detail`,
    `details`, and `reason`, and only direct properties; text under
    another name or one level down is not reported.
-   ARCH-34, ARCH-36, and ARCH-37 judge declared return types; they miss
    failures returned through wide types such as `mixed` or closures.
-   No rule forbids `return` in a `finally` block, which swallows an
    unwinding bug.
-   No rule forbids a `default` arm in a `match` over failures, which
    turns a new failure case into success; name the success case
    instead, such as `is_string($id) => $id`.

### Frontend

The same principle applies to TypeScript:

-   **One union with a `kind` field** holds the success and every
    failure. The success of a request has the kind `success` and the
    data; the types are in the core module `result` (ADR 051). A
    function whose success has a name of its own uses that, such as
    `sent` or `saved`, next to its refusals and the failures of the
    request. One `switch` over `kind` then handles everything, and
    TypeScript checks that it is complete: the switch returns a value,
    or its `default` assigns to `never`. A wrapper with an `ok` flag
    would need a second check for the reason, and failure classes would
    be compared by identity, which plain data does not need.
-   **Operations that must not run twice** name the case that no answer
    came. A timeout, a lost connection, or an answer that is not the
    app's, such as a 502 or 504 of a gateway, leaves the outcome unknown,
    so the API gateway turns them into a kind such as `outcomeUnknown`,
    and the page asks the user to check before trying again.
-   **Core `network`:** the RPC client and the file client never reject.
    They return the data or a failure (ADR 051), and gateways pass the
    failures on.
-   **Query adapter:** TanStack Query tells failure from success only by
    promise rejection; keeping old data on a failed refetch, not caching
    errors, and error boundaries depend on it. The core module
    `frontend/src/core/query` is the only importer of
    `@tanstack/react-query` (ARCH-40). It takes failure-returning
    functions and rejects internally with the typed failure value, never
    wrapped in an `Error`, so TanStack's mechanics work. Throwing and
    rejecting are allowed inside this adapter, because it adapts to the
    library's signalling. TanStack's own retries are off: the network
    client repeats requests where that is safe (ADR 051).
-   **Reads:** `defineRead()` and `definePagedRead()` describe data once,
    with its key and the function that loads it. The hooks `useRead()`,
    `useReads()`, and `usePagedRead()` return a state of their own
    instead of TanStack's flags, a union with a `kind` field:
    -   `idle`: nothing was asked for;
    -   `loading`: the first answer is on its way;
    -   `failed`: the last request failed, with the failure, the previous
        data if there is any, and `isRefreshing`;
    -   `loaded`: the data, with `isRefreshing`. A paged read also says
        what follows its pages: nothing, another page, one that loads, or
        one that failed to load.
-   **Reads are cancelled when nothing needs them any more**, such as
    after leaving the page or when a search has moved on. Every read gets
    a signal and passes it on to the network client. A cancelled request
    never shows as a failure.
-   **Changes:** `useChange()` runs a function that returns outcomes.
    `onOutcome` gets every outcome, the success, the refusals, and the
    request failures alike, and `onSettled` runs after it. Both run even
    if the user has left the page. A change is never cancelled or
    repeated by the adapter, and without a connection it fails at once
    instead of being sent later.
-   **Loading before a route shows:** a `beforeLoad` or a loader reads
    through `load()` of the cache in `core/query`, which rejects with the
    typed failure. The router then shows the `errorComponent` of the
    route, the page that offers to try again. Routes handle no failures
    themselves. `useLoadedRead()` then gives the page the data without a
    state to handle.
-   **Bugs in a read or a change** are thrown while rendering, so they
    reach the same error page instead of looking like a failure.
-   **Router:** TanStack Router is used directly. `throw redirect()` and
    `throw notFound()` are allowed only in `app/presentation/router.ts`
    and route definitions.
-   Everywhere else, `throw` and `Promise.reject` are allowed only for
    an `Unrecoverable` error class in a core module.

### Out of scope

-   A general rule that third-party libraries are used only behind
    adapters. Doctrine, `psr/log`, `composer/semver`, and the libraries
    of the design system stay as they are.
-   Plugins. They return with their own boundary (see Open Questions).

## Rationale

Option 3 makes every recoverable failure part of the type and lets
PHPStan check that callers handle each case, which neither `@throws`
(option 1) nor a boundary catch (option 4) can do. A generic wrapper
(option 2) would add unwrapping to every call without adding checks,
because PHP has no generics and the exhaustiveness check still rests on
union types.

Defining unrecoverable by cause gives a test that can be applied to
every case without debate. Converting vendor exceptions at the call site
keeps them from crossing modules, and checked exceptions without
`@throws` make PHPStan point to each place that still lets one through.

## Consequences

### Positive Consequences

-   Signatures show every failure path; adding a case makes PHPStan
    report every caller that does not handle it.
-   Infrastructure failures reach code that can react to them instead of
    ending as a `500`.
-   Bugs still crash, end in one handler, and are logged.
-   Failures are structured data, so logs and API problem codes
    (ADR 032) are built from them without parsing text.

### Negative Consequences / Trade-offs

-   Many more types: a failure type per public function, often with
    variant classes.
-   More mapping code in every layer.
-   Residual risk: a library that throws without declaring it is not
    reported by PHPStan, nor is an exception that escapes a closure.
    Such an exception ends in the crash handler as a logged `500`.
-   KCMS's logger deviates from PSR-3 for invalid levels.

### Neutral Consequences

-   The OpenAPI generator in `tools/openapi` (ADR 029) emits hydrator
    failures `Hydrate<Model>Failure` instead of exceptions. `tools/`
    itself stays outside the rules; only its template changes.
-   Tests keep using exceptions freely.

## Implementation Notes

-   The migration replaced the 18 exception classes feature by feature
    and core module by core module; the PHP enforcement rules
    (ARCH-31 to ARCH-37) were switched on when it was complete.
-   A migration has no failure return: Doctrine Migrations signals a
    failed `up()` by an exception. A migration reports an environment
    failure, such as missing random bytes, with `abortIf()`, whose
    `AbortMigration` the migration runner turns into a failure.
-   The practical guide with examples is
    [docs/code-style.md](../../code-style.md).

## Security Considerations

-   API problems for unrecoverable errors carry no details, so stack
    traces and internals never reach clients (ADR 032).
-   Failures carry no free text, which keeps user input and personal
    data out of error texts and log messages (ADR 035).

## Open Questions

-   [ ] When plugins return, how does the plugin boundary work? Plugin
    code may throw anything, so the boundary has to convert it
    (ADRs 009 to 013).

## References

-   [PHPStan: Exceptions](https://phpstan.org/blog/bring-your-exceptions-under-control)
-   [PHP RFC: `#[\NoDiscard]`](https://wiki.php.net/rfc/marking_return_value_as_important)
-   [PSR-3: Logger Interface](https://www.php-fig.org/psr/psr-3/)
-   [TanStack Query](https://tanstack.com/query)
-   [docs/code-style.md](../../code-style.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Initial proposal        Project stakeholders

  2026-12-21              Use an example that     Project stakeholders
                          can throw for
                          unreachable vendor
                          exceptions

  2026-12-21              Failures never nest;    Project stakeholders
                          detail is lifted into
                          a case or logged where
                          it happens

  2026-12-21              Renumber from 036,      Project stakeholders
                          which the groups ADR
                          took

  2026-12-22              Switch on the PHP       Project stakeholders
                          enforcement as
                          ARCH-31 to ARCH-37;
                          no ORM stubs

  2026-12-22              List the text that      Project stakeholders
                          reaches the wire and
                          the known gaps in the
                          enforcement; public
                          pages answer a 500
                          problem

  2026-12-29              Decide the TypeScript   Project stakeholders
                          details: one union with
                          the kind success, and
                          loading failures reach
                          the error page of the
                          route

  2026-12-29              Describe the            Project stakeholders
                          TypeScript adapters as
                          built; check with
                          ARCH-40 that only
                          `core/query` uses
                          TanStack Query

  -----------------------------------------------------------------------
