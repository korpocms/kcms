<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * A registration request, or a decision on one, was refused.
 */
final class RegistrationRejected extends \RuntimeException
{
    public function __construct(public readonly RegistrationProblem $problem, ?\Throwable $previous = null)
    {
        parent::__construct(match ($problem) {
            RegistrationProblem::InvalidData => 'The e-mail address, a name, or the birthday is invalid.',
            RegistrationProblem::UnknownRequest => 'No pending registration request has this ID.',
            RegistrationProblem::EmailTaken => 'An account with this e-mail address exists already.',
            RegistrationProblem::CreationRefused => 'The account or the member could not be created.',
            RegistrationProblem::MemberHasAccount => 'The member has an account already.',
        }, 0, $previous);
    }
}
