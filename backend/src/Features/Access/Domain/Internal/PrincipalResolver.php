<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\FindUserByIdFailure;
use Kcms\Features\Access\Domain\Ports\UserRepository;

/**
 * Turns a session token into the request's principal (ADR 027). Without a
 * valid session, or for a blocked account, the principal is anonymous
 * with the always-granted permissions.
 */
final readonly class PrincipalResolver
{
    public function __construct(
        private SessionService $sessions,
        private UserRepository $users,
        private PrincipalFactory $principals,
    ) {}

    #[\NoDiscard]
    public function resolve(#[\SensitiveParameter] ?string $token): Principal|ResolvePrincipalFailure
    {
        if (null === $token) {
            return $this->principals->visitor();
        }
        $session = $this->sessions->resolve($token);
        if ($session instanceof ResolveSessionFailure) {
            return match ($session) {
                ResolveSessionFailure::NotFound => $this->principals->visitor(),
                ResolveSessionFailure::DatabaseFailed => ResolvePrincipalFailure::DatabaseFailed,
            };
        }
        $user = $this->activeUser($session->userId);
        if ($user instanceof ActiveUserFailure) {
            return match ($user) {
                ActiveUserFailure::NotFound, ActiveUserFailure::Blocked => $this->principals->visitor(),
                ActiveUserFailure::DatabaseFailed => ResolvePrincipalFailure::DatabaseFailed,
            };
        }
        $principal = $this->principals->user($user);
        if ($principal instanceof UserPrincipalFailure) {
            return match ($principal) {
                UserPrincipalFailure::CorruptUserId => ResolvePrincipalFailure::CorruptUserId,
                UserPrincipalFailure::DatabaseFailed => ResolvePrincipalFailure::DatabaseFailed,
            };
        }

        return $principal;
    }

    /**
     * The principal of the account, as a session of it would have it, or
     * the anonymous principal if the account does not exist or is
     * blocked.
     */
    #[\NoDiscard]
    public function accountPrincipal(string $userId): AccountPrincipalFailure|Principal
    {
        $user = $this->activeUser($userId);
        if ($user instanceof ActiveUserFailure) {
            return match ($user) {
                ActiveUserFailure::NotFound, ActiveUserFailure::Blocked => $this->principals->visitor(),
                ActiveUserFailure::DatabaseFailed => AccountPrincipalFailure::DatabaseFailed,
            };
        }
        $principal = $this->principals->user($user);
        if ($principal instanceof UserPrincipalFailure) {
            return match ($principal) {
                UserPrincipalFailure::CorruptUserId => AccountPrincipalFailure::CorruptUserId,
                UserPrincipalFailure::DatabaseFailed => AccountPrincipalFailure::DatabaseFailed,
            };
        }

        return $principal;
    }

    /**
     * The user with this ID, unless it does not exist or is blocked.
     */
    #[\NoDiscard]
    public function activeUser(string $id): ActiveUserFailure|User
    {
        $user = $this->users->findById($id);
        if ($user instanceof FindUserByIdFailure) {
            return match ($user) {
                FindUserByIdFailure::NotFound => ActiveUserFailure::NotFound,
                FindUserByIdFailure::DatabaseFailed => ActiveUserFailure::DatabaseFailed,
            };
        }

        return null === $user->blockedAt ? $user : ActiveUserFailure::Blocked;
    }
}
