<?php

declare(strict_types=1);

namespace Kcms\Core\Result\PublicApi;

/**
 * Marks every expected, recoverable error: one a caller can handle, such
 * as invalid input, a missing record or an unreachable remote service. A
 * method that can fail this way returns the failure next to its success
 * type instead of throwing it.
 *
 * Error enums and `final readonly` error classes implement it; error
 * interfaces marked `@phpstan-sealed` extend it, so callers can handle
 * every case. A failure is never a \Throwable. A broken invariant in
 * KCMS's own code is no failure but an Unrecoverable.
 *
 * See ADR 037 and docs/code-style.md.
 */
interface Failure {}
