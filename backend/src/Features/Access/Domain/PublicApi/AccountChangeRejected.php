<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A change of an account was refused.
 */
final class AccountChangeRejected extends \RuntimeException
{
    public function __construct(public readonly AccountChangeProblem $problem, ?\Throwable $previous = null)
    {
        parent::__construct(match ($problem) {
            AccountChangeProblem::UnknownUser => 'No user has this ID.',
            AccountChangeProblem::LastAdministrator => 'The last active administrator can be neither blocked nor lose administration.',
            AccountChangeProblem::OwnAccount => 'Nobody changes the administration or block of their own account.',
        }, 0, $previous);
    }
}
