# Code Style

This guide collects the coding rules of KCMS that go beyond formatting.
Formatting itself is left to the formatters (`composer format`, Biome).
Each section names the ADR that records the decision; the
[architecture enforcement matrix](architecture/architecture-enforcement.md)
lists the rules that are checked automatically.

The rules apply to `backend/src`, `backend/bin`, `backend/bootstrap.php`,
`backend/migrations`, `public/`, and `frontend/src`. Tests and `tools/`
are not covered.

## Errors

Decision: [ADR 037](architecture/adr/037_typed_failures_instead_of_exceptions.md).
The architecture rules ARCH-31 to ARCH-37 of the
[enforcement matrix](architecture/architecture-enforcement.md) check
these rules in the PHP application code.

### Rules

- **Return failures, throw only for bugs.** Everything a caller at any
  level could react to is returned as a typed failure, including an
  unreachable database, a full disk, or a failed HTTP request.
- **Unrecoverable means a bug in KCMS.** Ask: could a correct program
  reach this? Then it is a failure. Input, stored data, configuration,
  the environment, and time never cause an `Unrecoverable`. A corrupt
  configuration file is a failure; so is `random_bytes()` failing.
- **Throw only `Unrecoverable`** (`Kcms\Core\Result\PublicApi`) or a
  subclass. Its first argument states the broken invariant.
- **Every failure implements `Failure`** (`Kcms\Core\Result\PublicApi`).
- **Failure shapes:** a plain enum with data-less cases; a sealed
  interface whose variants are one enum plus `final readonly` classes;
  or a single `final readonly` class.
- **Return shapes:** a single type, `Success|XFailure`, or `?XFailure`
  when there is nothing to return (`null` means success). No other
  unions: not `?User|FindUserFailure`, but `UserLookup|FindUserFailure`.
- **`#[\NoDiscard]`** on every function whose return type contains a
  failure. No `(void)` casts of such calls outside tests.
- **No free text in failures.** No `string $message` or `$detail`; use
  enum cases and typed data. Text is written only when presenting or
  logging.
- **Map at every layer.** Each layer turns the failures from below into
  its own failures. Failures of another layer or module are never
  returned unchanged.
- **One failure type per function.** Each failure type belongs to one
  public or protected function; implementing and overriding methods
  count as the same function. A variant belongs to one sealed
  interface only.
- **Catch vendor exceptions at the call site,** by their specific type,
  in the wrapper KCMS owns. Never catch `\Throwable`, `\Exception`,
  `\Error`, `Unrecoverable`, or KCMS's own types; only `Kernel::guard`
  does that.
- **No `@throws`** in KCMS code. PHPStan's checked exceptions then
  demand that each vendor exception is caught where it is triggered.
- **Clean up with `try`/`finally`,** without `catch`, when a bug must
  not leave work half done.

### Naming

- The failure of a function is named `<Function>Failure` and lives in
  the namespace of the declaring class: `login()` returns
  `LoginFailure`.
- Name the thing when the verb alone is vague: `findByEmail()` in an
  account repository returns `FindAccountFailure`; `Email::parse()`
  returns `ParseEmailFailure`.
- Generated request hydrators return `Hydrate<Model>Failure`.
- Variants describe the case: `LoginRefused`, `LoginThrottled`.

### A plain enum

Use an enum when no case carries data.

```php
enum RevokeSessionFailure implements Failure
{
    case NotFound;
    case DatabaseUnavailable;
}
```

### A sealed interface with variants

Data-less cases go into one enum, cases with data into `final readonly`
classes. PHPStan rejects any other implementation of the interface.

```php
/** @phpstan-sealed LoginRefused|LoginThrottled */
interface LoginFailure extends Failure
{
}

enum LoginRefused implements LoginFailure
{
    case WrongCredentials;
    case AccountDisabled;
    case DatabaseUnavailable;
}

final readonly class LoginThrottled implements LoginFailure
{
    public function __construct(public DateTimeImmutable $retryAt)
    {
    }
}
```

### Signatures and `#[\NoDiscard]`

```php
#[\NoDiscard]
public function login(Credentials $credentials): LoginOutcome|LoginFailure

// Nothing to return: null means success.
#[\NoDiscard]
public function revoke(SessionId $id): ?RevokeSessionFailure
```

```php
$failure = $this->sessions->revoke($id);
if ($failure !== null) {
    return LogoutFailure::SessionStoreUnavailable;
}
```

### Catching a vendor exception

Catch the specific type where the call happens and return a failure.
A private helper may return the failure type of the public method it
serves.

```php
use Doctrine\DBAL\Exception as DbalException;

#[\NoDiscard]
public function findByEmail(Email $email): Account|FindAccountFailure
{
    try {
        $row = $this->connection->fetchAssociative(
            'SELECT id, status FROM accounts WHERE email = ?',
            [$email->value],
        );
    } catch (DbalException) {
        return FindAccountFailure::DatabaseUnavailable;
    }

    if ($row === false) {
        return FindAccountFailure::NotFound;
    }

    return $this->toAccount($row);
}

/** @param array<string, mixed> $row */
private function toAccount(array $row): Account|FindAccountFailure
{
    // Stored data can be wrong: tryFrom(), never from().
    $status = AccountStatus::tryFrom($row['status']);
    if ($status === null) {
        return FindAccountFailure::CorruptRecord;
    }

    return new Account(AccountId::fromStored($row['id']), $status);
}
```

### A vendor exception a correct program cannot reach

Rethrow it as `Unrecoverable` with the original as `previous`. Where
PHPStan already proves that a call cannot throw, such as
`new DateTimeImmutable('now', new DateTimeZone('UTC'))`, write no catch:
it reports a catch that can never run.

```php
/** @param list<int> $ids */
private static function encode(array $ids): string
{
    try {
        return json_encode(['ids' => $ids], JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        throw new Unrecoverable('a list of integers always encodes as JSON', $e);
    }
}
```

### Value objects

A value object that can reject input has a private constructor and a
static `parse()`. A public constructor that throws on input is not
allowed.

```php
final readonly class Email
{
    private function __construct(public string $value)
    {
    }

    #[\NoDiscard]
    public static function parse(string $input): self|ParseEmailFailure
    {
        $email = trim($input);
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            return ParseEmailFailure::Malformed;
        }

        return new self($email);
    }
}
```

### No nesting

A failure never holds another failure as its cause. When the caller
needs more detail about an error, choose one of two ways:

- Lift the detail into a specific case of the caller's own failure:
  an enum case, or a field of a variant class.
- Log the detailed failure where it happens, and return a coarser
  failure of the caller's own.

```php
// Bad: the cause nests
final readonly class JobFailed implements RunJobFailure
{
    public function __construct(public Failure $cause) {}
}

// Good: the job logs the detail where it happens and returns a coarse case
$checked = $this->updateCheck->run();
if ($checked instanceof CheckUpdatesFailure) {
    $this->logger->warning('Update check failed', ['failure' => $checked]);

    return RunJobFailure::Failed;
}
```

### Logging a failure

Pass the failure in the context. Core `Logging` turns it into
structured data: its type, and its case or fields.

```php
$this->logger->warning('Update check failed', ['failure' => $failure]);
```

### Handling every case

Use `match (true)` with one `instanceof` arm per variant, then `match`
over the enum. PHPStan checks both for exhaustiveness, so a new case
shows up at every caller.

```php
return match (true) {
    $failure instanceof LoginRefused => match ($failure) {
        LoginRefused::WrongCredentials,
        LoginRefused::AccountDisabled => Problem::business(AccessErrorCode::LoginRefused),
        LoginRefused::DatabaseUnavailable => Problem::unavailable(),
    },
    $failure instanceof LoginThrottled => Problem::throttled($failure->retryAt),
};
```

Never mix `instanceof` arms and `=== Enum::Case` arms in one
`match (true)`. PHPStan can then report a false "does not handle
remaining value: true".

```php
// Wrong
return match (true) {
    $failure === LoginRefused::WrongCredentials => ...,
    $failure === LoginRefused::AccountDisabled => ...,
    $failure instanceof LoginThrottled => ...,
};
```

### Crashes

`Kernel::guard` in `App/Composition` is the only place that catches
`\Throwable`. It logs the error and answers with a `500` problem without
details, for public pages too until they have an error page of their
own, and exit code 1 for cron runs. Code that must undo work when a bug unwinds uses
`try`/`finally`:

```php
$this->maintenance->enable();
try {
    $failure = $this->installer->install($release);
} finally {
    $this->maintenance->disable();
}
```

### PSR-3

Core `Logging` implements `Psr\Log\LoggerInterface` but throws
`Unrecoverable` for an invalid log level instead of PSR-3's
`InvalidArgumentException`: an invalid level is a bug of the caller.

### TypeScript

The same principle applies:

- The success and every failure are one union with a `kind` field,
  handled by one exhaustive `switch`. A switch that returns a value is
  checked by TypeScript; any other ends with a `never` check.
- The RPC client of `core/network` returns `RequestResult<T>` from
  `core/result`: the kind `success` with the data, or a request failure.
  Gateways and facades return failures too, and never reject.
- A read returns `RequestResult<T>` and passes the `signal` it gets on to
  the RPC client. A change returns its own outcomes next to the request
  failures, without a `signal`.
- Only `core/query` imports `@tanstack/react-query` (ARCH-40). It takes
  failure-returning functions and exposes its own state: idle, loading,
  failed with the previous data, or loaded, the last two with a
  refreshing flag.
- `throw redirect()` and `throw notFound()` only in
  `app/presentation/router.ts` and route definitions.
- Otherwise `throw` and `Promise.reject` only for an `Unrecoverable`
  error class in a core module.

```ts
// Gateway: refusals get a kind, other failures pass through.
async rename(id, name): Promise<RenameOutcome> {
  const result = await rpc.call<unknown>("v1/files.rename", { id, name });
  if (result.kind === "success") {
    return { kind: "renamed" };
  }
  return result.kind === "serverError" && result.code === NAME_TAKEN
    ? { kind: "nameTaken" }
    : result;
}

// View model: one switch covers the outcome and every failure.
const cache = useReadCache();
const rename = useChange({
  run: (name: string) => facade.rename(id, name),
  onOutcome: (outcome) => {
    setProblem(problemOf(outcome));
    return cache.invalidate(["files"]);
  },
});

function problemOf(outcome: ReportedOutcome<RenameOutcome>): NameProblem {
  switch (outcome.kind) {
    case "renamed":
      return "none";
    case "nameTaken":
      return "taken";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
```

## More to Come

Later sections will cover avoiding `mixed` in favour of specific types
and making invalid states unrepresentable.
