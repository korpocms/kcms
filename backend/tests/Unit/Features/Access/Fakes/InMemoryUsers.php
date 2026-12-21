<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\UserRepository;

final class InMemoryUsers implements UserRepository
{
    /** @var array<string, User> */
    public array $users = [];

    /** @var array<string, list<string>> */
    public array $roleIds = [];

    public function byId(string $id): ?User
    {
        return $this->users[$id] ?? null;
    }

    public function byEmail(string $email): ?User
    {
        foreach ($this->users as $user) {
            if ($user->email === $email) {
                return $user;
            }
        }

        return null;
    }

    public function count(): int
    {
        return count($this->users);
    }

    public function add(User $user, array $roleIds): void
    {
        $this->users[$user->id] = $user;
        $this->roleIds[$user->id] = $roleIds;
    }

    public function changePasswordHash(string $userId, string $passwordHash): void
    {
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $passwordHash, $user->blocked, $user->createdAt);
    }
}
