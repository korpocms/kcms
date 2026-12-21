<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A change of members or statuses was refused. The message says why.
 */
final class MembersFailed extends \RuntimeException
{
    public function __construct(public readonly MembersProblem $problem, string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
