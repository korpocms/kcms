<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A change of semesters or positions was refused. The message says why.
 */
final class SemestersFailed extends \RuntimeException
{
    public function __construct(public readonly SemestersProblem $problem, string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
