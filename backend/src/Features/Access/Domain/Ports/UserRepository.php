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

    public function add(User $user): void;

    /**
     * @return list<User> ordered by display name and e-mail address
     */
    public function all(): array;

    /**
     * @return list<User> the users whose admin time is set, blocked or not
     */
    public function administrators(): array;

    public function changeAdminAt(string $userId, ?\DateTimeImmutable $adminAt): void;

    public function changeBlockedAt(string $userId, ?\DateTimeImmutable $blockedAt): void;

    public function changePasswordHash(string $userId, string $passwordHash): void;
}
