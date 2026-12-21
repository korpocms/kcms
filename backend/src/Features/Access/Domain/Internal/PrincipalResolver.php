<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Access\Domain\Model\User;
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

    public function resolve(#[\SensitiveParameter] ?string $token): Principal
    {
        $session = null === $token ? null : $this->sessions->resolve($token);
        $user = null === $session ? null : $this->activeUser($session->userId);

        return null === $user ? $this->principals->visitor() : $this->forUser($user);
    }

    public function forUser(User $user): Principal
    {
        return $this->principals->user($user);
    }

    /**
     * The user with this ID, unless it does not exist or is blocked.
     */
    public function activeUser(string $id): ?User
    {
        $user = $this->users->byId($id);

        return null === $user || null !== $user->blockedAt ? null : $user;
    }
}
