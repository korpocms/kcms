<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\UserCreationProblem;
use Kcms\Features\Access\Domain\PublicApi\UserCreationRejected;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreationProblem;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;

/**
 * Creates the account of a registration request as a user of the Access
 * feature, which checks access.users.create.
 */
final readonly class AccessRegistrationAccountCreator implements AccountCreator
{
    public function __construct(private AccessFacade $access) {}

    public function createAccount(string $email, string $displayName): string
    {
        try {
            return $this->access->createUser($email, $displayName);
        } catch (UserCreationRejected $rejected) {
            throw new CreationRejected($rejected->getMessage(), UserCreationProblem::EmailTaken === $rejected->problem ? CreationProblem::EmailTaken : CreationProblem::Refused, $rejected);
        }
    }
}
