<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\User;

interface UserRepository
{
    public function byId(string $id): ?User;

    /**
     * @param string $email lower-cased
     */
    public function byEmail(string $email): ?User;

    public function count(): int;

    /**
     * Adds a user holding the given roles.
     *
     * @param list<string> $roleIds
     */
    public function add(User $user, array $roleIds): void;

    public function changePasswordHash(string $userId, string $passwordHash): void;
}
