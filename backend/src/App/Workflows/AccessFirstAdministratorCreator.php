<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\CreateFirstAdministratorFailure as AccessCreateFirstAdministratorFailure;
use Kcms\Features\Installation\Domain\Extensions\CreateFirstAdministratorFailure;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;

/**
 * Creates the first administrator of the setup (Installation) as a user
 * of the Access feature, which owns accounts. The Access facade exists
 * only once a database is configured, so it is asked for when needed.
 */
final readonly class AccessFirstAdministratorCreator implements FirstAdministratorCreator
{
    /**
     * @param \Closure(): ?AccessFacade $access the Access facade, or null while no database is configured
     */
    public function __construct(private \Closure $access) {}

    #[\NoDiscard]
    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): ?CreateFirstAdministratorFailure
    {
        $access = ($this->access)();
        if (null === $access) {
            return CreateFirstAdministratorFailure::Unavailable;
        }
        $refused = $access->createFirstAdministrator($email, $displayName, $password);

        return match ($refused) {
            null => null,
            AccessCreateFirstAdministratorFailure::UsersExist => CreateFirstAdministratorFailure::UsersExist,
            AccessCreateFirstAdministratorFailure::InvalidEmail => CreateFirstAdministratorFailure::InvalidEmail,
            AccessCreateFirstAdministratorFailure::InvalidDisplayName => CreateFirstAdministratorFailure::InvalidDisplayName,
            AccessCreateFirstAdministratorFailure::PasswordTooShort => CreateFirstAdministratorFailure::PasswordTooShort,
            AccessCreateFirstAdministratorFailure::PasswordTooLong => CreateFirstAdministratorFailure::PasswordTooLong,
            AccessCreateFirstAdministratorFailure::RandomnessFailed,
            AccessCreateFirstAdministratorFailure::DatabaseFailed => CreateFirstAdministratorFailure::Unavailable,
        };
    }
}
