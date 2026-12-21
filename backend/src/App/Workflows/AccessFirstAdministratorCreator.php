<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AdministratorProblem;
use Kcms\Features\Access\Domain\PublicApi\AdministratorRejected;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorRejected;

/**
 * Creates the first administrator of the setup (Installation) as a user
 * of the Access feature, which owns users and roles.
 */
final readonly class AccessFirstAdministratorCreator implements FirstAdministratorCreator
{
    public function __construct(private AccessFacade $access) {}

    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): void
    {
        try {
            $this->access->createFirstAdministrator($email, $displayName, $password);
        } catch (AdministratorRejected $rejected) {
            throw new FirstAdministratorRejected(match ($rejected->problem) {
                AdministratorProblem::UsersExist => 'The database already has users.',
                AdministratorProblem::InvalidEmail => 'The e-mail address is invalid.',
                AdministratorProblem::InvalidDisplayName => 'The name must have 1 to 100 characters.',
                AdministratorProblem::PasswordTooShort => 'The password is too short.',
                AdministratorProblem::PasswordTooLong => 'The password is too long.',
            }, 0, $rejected);
        }
    }
}
