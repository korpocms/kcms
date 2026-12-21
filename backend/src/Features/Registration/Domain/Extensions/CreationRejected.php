<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * The account or the member of a request could not be created or linked.
 */
final class CreationRejected extends \RuntimeException
{
    public function __construct(string $message, public readonly CreationProblem $problem = CreationProblem::Refused, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
