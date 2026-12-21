<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\UserCreationProblem;
use Kcms\Features\Access\Domain\PublicApi\UserCreationRejected;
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
        $id = $this->security->delegate(RegistrationPermission::Manage, [AccessPermission::CreateUsers], function () use ($email, $displayName): string {
            try {
                return $this->access->createUser($email, $displayName);
            } catch (UserCreationRejected $rejected) {
                throw new CreationRejected($rejected->getMessage(), UserCreationProblem::EmailTaken === $rejected->problem ? CreationProblem::EmailTaken : CreationProblem::Refused, $rejected);
            }
        });
        if ($id instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($id);
        }

        return $id;
    }
}
