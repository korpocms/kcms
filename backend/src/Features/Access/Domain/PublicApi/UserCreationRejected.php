<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * An account could not be created.
 */
final class UserCreationRejected extends \RuntimeException
{
    public function __construct(public readonly UserCreationProblem $problem, ?\Throwable $previous = null)
    {
        parent::__construct(match ($problem) {
            UserCreationProblem::InvalidData => 'The e-mail address or the display name is invalid.',
            UserCreationProblem::EmailTaken => 'An account with this e-mail address exists already.',
        }, 0, $previous);
    }
}
