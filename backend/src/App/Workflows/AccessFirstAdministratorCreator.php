<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\CreateFirstAdministratorFailure;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorRejected;

/**
 * Creates the first administrator of the setup (Installation) as a user
 * of the Access feature, which owns accounts.
 */
final readonly class AccessFirstAdministratorCreator implements FirstAdministratorCreator
{
    public function __construct(private AccessFacade $access) {}

    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): void
    {
        $refused = $this->access->createFirstAdministrator($email, $displayName, $password);
        if (null !== $refused) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw match ($refused) {
                CreateFirstAdministratorFailure::UsersExist => new FirstAdministratorRejected('The database already has users.'),
                CreateFirstAdministratorFailure::InvalidEmail => new FirstAdministratorRejected('The e-mail address is invalid.'),
                CreateFirstAdministratorFailure::InvalidDisplayName => new FirstAdministratorRejected('The name must have 1 to 100 characters.'),
                CreateFirstAdministratorFailure::PasswordTooShort => new FirstAdministratorRejected('The password is too short.'),
                CreateFirstAdministratorFailure::PasswordTooLong => new FirstAdministratorRejected('The password is too long.'),
                CreateFirstAdministratorFailure::RandomnessFailed,
                CreateFirstAdministratorFailure::DatabaseFailed => new \RuntimeException(sprintf('Cannot create the first administrator: %s.', $refused->name)),
            };
        }
    }
}
