<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\User;

interface UserRepository
{
    #[\NoDiscard]
    public function findById(string $id): FindUserByIdFailure|User;

    /**
     * The users with these IDs, in no particular order. IDs without a
     * user are left out.
     *
     * @param list<string> $ids
     *
     * @return FindUsersByIdsFailure|list<User>
     */
    #[\NoDiscard]
    public function findByIds(array $ids): array|FindUsersByIdsFailure;

    /**
     * @param string $email lower-cased
     */
    #[\NoDiscard]
    public function findByEmail(string $email): FindUserByEmailFailure|User;

    #[\NoDiscard]
    public function count(): CountUsersFailure|int;

    #[\NoDiscard]
    public function add(User $user): ?AddUserFailure;

    /**
     * @return AllUsersFailure|list<User> ordered by display name and e-mail address
     */
    #[\NoDiscard]
    public function all(): AllUsersFailure|array;

    /**
     * The users with the IDs, blocked or not; unknown IDs are left out.
     *
     * @param non-empty-list<string> $ids
     *
     * @return list<User>|UsersByIdsFailure
     */
    #[\NoDiscard]
    public function byIds(array $ids): array|UsersByIdsFailure;

    /**
     * @return AdministratorsFailure|list<User> the users whose admin time is set, blocked or not
     */
    #[\NoDiscard]
    public function administrators(): AdministratorsFailure|array;

    #[\NoDiscard]
    public function changeAdminAt(string $userId, ?\DateTimeImmutable $adminAt): ?ChangeAdminAtFailure;

    #[\NoDiscard]
    public function changeBlockedAt(string $userId, ?\DateTimeImmutable $blockedAt): ?ChangeBlockedAtFailure;

    #[\NoDiscard]
    public function changePasswordHash(string $userId, string $passwordHash): ?ChangePasswordHashFailure;
}
