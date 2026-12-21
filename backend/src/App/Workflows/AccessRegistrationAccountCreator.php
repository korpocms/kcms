<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\CreateUserDenied;
use Kcms\Features\Access\Domain\PublicApi\CreateUserFailure;
use Kcms\Features\Access\Domain\PublicApi\CreateUserRefused;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreationProblem;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;

/**
 * Creates the account of a registration request as a user of the Access
 * feature. Accepting a request includes creating its account, so the
 * caller who may handle requests is lent access.users.create for it
 * (ADR 027).
 */
final readonly class AccessRegistrationAccountCreator implements AccountCreator
{
    public function __construct(
        private AccessFacade $access,
        private Security $security,
    ) {}

    public function createAccount(string $email, string $displayName): string
    {
        $id = $this->security->delegate(RegistrationPermission::Manage, [AccessPermission::CreateUsers], fn (): CreateUserFailure|string => $this->access->createUser($email, $displayName));
        if ($id instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($id);
        }
        if ($id instanceof CreateUserFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw match (true) {
                $id instanceof CreateUserDenied => new AuthorizationFailed(AccessPermission::CreateUsers->permissionName(), $id->principalIsAnonymous),
                $id instanceof CreateUserRefused => match ($id) {
                    CreateUserRefused::InvalidData => new CreationRejected('The e-mail address or the display name is invalid.'),
                    CreateUserRefused::EmailTaken => new CreationRejected('An account with this e-mail address exists already.', CreationProblem::EmailTaken),
                    CreateUserRefused::RandomnessFailed, CreateUserRefused::DatabaseFailed => new \RuntimeException(sprintf('Cannot create the account: %s.', $id->name)),
                },
            };
        }

        return $id;
    }
}
