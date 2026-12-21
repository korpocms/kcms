<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\UserRepository;

final class InMemoryUsers implements UserRepository
{
    /** @var array<string, User> */
    public array $users = [];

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

    public function add(User $user): void
    {
        $this->users[$user->id] = $user;
    }

    public function all(): array
    {
        return array_values($this->users);
    }

    public function administrators(): array
    {
        return array_values(array_filter($this->users, static fn (User $user): bool => null !== $user->adminAt));
    }

    public function changeAdminAt(string $userId, ?\DateTimeImmutable $adminAt): void
    {
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $user->passwordHash, $user->blockedAt, $adminAt, $user->createdAt);
    }

    public function changeBlockedAt(string $userId, ?\DateTimeImmutable $blockedAt): void
    {
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $user->passwordHash, $blockedAt, $user->adminAt, $user->createdAt);
    }

    public function changePasswordHash(string $userId, string $passwordHash): void
    {
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $passwordHash, $user->blockedAt, $user->adminAt, $user->createdAt);
    }
}
