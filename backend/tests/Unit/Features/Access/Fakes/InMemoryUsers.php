<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\AddUserFailure;
use Kcms\Features\Access\Domain\Ports\AdministratorsFailure;
use Kcms\Features\Access\Domain\Ports\AllUsersFailure;
use Kcms\Features\Access\Domain\Ports\ChangeAdminAtFailure;
use Kcms\Features\Access\Domain\Ports\ChangeBlockedAtFailure;
use Kcms\Features\Access\Domain\Ports\ChangePasswordHashFailure;
use Kcms\Features\Access\Domain\Ports\CountUsersFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByEmailFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByIdFailure;
use Kcms\Features\Access\Domain\Ports\FindUsersByIdsFailure;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Kcms\Features\Access\Domain\Ports\UsersByIdsFailure;

final class InMemoryUsers implements UserRepository
{
    /** @var array<string, User> */
    public array $users = [];

    /** While true, every call fails as if the database were unreachable. */
    public bool $unavailable = false;

    public function findById(string $id): FindUserByIdFailure|User
    {
        if ($this->unavailable) {
            return FindUserByIdFailure::DatabaseFailed;
        }

        return $this->users[$id] ?? FindUserByIdFailure::NotFound;
    }

    public function findByIds(array $ids): array|FindUsersByIdsFailure
    {
        if ($this->unavailable) {
            return FindUsersByIdsFailure::DatabaseFailed;
        }

        return array_values(array_filter($this->users, static fn (User $user): bool => in_array($user->id, $ids, true)));
    }

    public function findByEmail(string $email): FindUserByEmailFailure|User
    {
        if ($this->unavailable) {
            return FindUserByEmailFailure::DatabaseFailed;
        }
        foreach ($this->users as $user) {
            if ($user->email === $email) {
                return $user;
            }
        }

        return FindUserByEmailFailure::NotFound;
    }

    public function count(): CountUsersFailure|int
    {
        return $this->unavailable ? CountUsersFailure::DatabaseFailed : count($this->users);
    }

    public function add(User $user): ?AddUserFailure
    {
        if ($this->unavailable) {
            return AddUserFailure::DatabaseFailed;
        }
        $this->users[$user->id] = $user;

        return null;
    }

    public function all(): AllUsersFailure|array
    {
        return $this->unavailable ? AllUsersFailure::DatabaseFailed : array_values($this->users);
    }

    public function byIds(array $ids): array|UsersByIdsFailure
    {
        return $this->unavailable ? UsersByIdsFailure::DatabaseFailed : array_values(array_intersect_key($this->users, array_flip($ids)));
    }

    public function administrators(): AdministratorsFailure|array
    {
        return $this->unavailable ? AdministratorsFailure::DatabaseFailed : array_values(array_filter($this->users, static fn (User $user): bool => null !== $user->adminAt));
    }

    public function changeAdminAt(string $userId, ?\DateTimeImmutable $adminAt): ?ChangeAdminAtFailure
    {
        if ($this->unavailable) {
            return ChangeAdminAtFailure::DatabaseFailed;
        }
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $user->passwordHash, $user->blockedAt, $adminAt, $user->createdAt);

        return null;
    }

    public function changeBlockedAt(string $userId, ?\DateTimeImmutable $blockedAt): ?ChangeBlockedAtFailure
    {
        if ($this->unavailable) {
            return ChangeBlockedAtFailure::DatabaseFailed;
        }
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $user->passwordHash, $blockedAt, $user->adminAt, $user->createdAt);

        return null;
    }

    public function changePasswordHash(string $userId, string $passwordHash): ?ChangePasswordHashFailure
    {
        if ($this->unavailable) {
            return ChangePasswordHashFailure::DatabaseFailed;
        }
        $user = $this->users[$userId];
        $this->users[$userId] = new User($user->id, $user->email, $user->displayName, $passwordHash, $user->blockedAt, $user->adminAt, $user->createdAt);

        return null;
    }
}
