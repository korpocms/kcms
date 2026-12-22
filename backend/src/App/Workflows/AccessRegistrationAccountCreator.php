<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\CreateUserDenied;
use Kcms\Features\Access\Domain\PublicApi\CreateUserFailure;
use Kcms\Features\Access\Domain\PublicApi\CreateUserRefused;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreateAccountDenied;
use Kcms\Features\Registration\Domain\Extensions\CreateAccountFailure;
use Kcms\Features\Registration\Domain\Extensions\CreateAccountRefused;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;

/**
 * Creates the account of a registration request as a user of the Access
 * feature. Accepting a request includes creating its account, so the
 * caller who may handle requests is lent access.users.manage for it
 * (ADR 027).
 */
final readonly class AccessRegistrationAccountCreator implements AccountCreator
{
    public function __construct(
        private AccessFacade $access,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function createAccount(string $email, string $displayName): CreateAccountFailure|string
    {
        $id = $this->security->delegate(RegistrationPermission::Manage, [AccessPermission::ManageUsers], fn (): CreateUserFailure|string => $this->access->createUser($email, $displayName));

        return match (true) {
            $id instanceof DelegateFailure => new CreateAccountDenied($id->principalIsAnonymous),
            $id instanceof CreateUserDenied => new CreateAccountDenied($id->principalIsAnonymous),
            $id instanceof CreateUserRefused => match ($id) {
                CreateUserRefused::InvalidData => CreateAccountRefused::InvalidData,
                CreateUserRefused::EmailTaken => CreateAccountRefused::EmailTaken,
                CreateUserRefused::RandomnessFailed, CreateUserRefused::DatabaseFailed => CreateAccountRefused::Failed,
            },
            is_string($id) => $id,
        };
    }
}
