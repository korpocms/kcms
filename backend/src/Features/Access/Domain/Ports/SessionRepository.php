<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\Session;

/**
 * Sessions are expiring rows (ADR 033): reads ignore sessions whose
 * expiry has passed, whether or not they are deleted yet.
 */
interface SessionRepository
{
    #[\NoDiscard]
    public function add(Session $session): ?AddSessionFailure;

    #[\NoDiscard]
    public function findUnexpired(string $tokenHash, \DateTimeImmutable $now): FindSessionFailure|Session;

    #[\NoDiscard]
    public function touch(string $tokenHash, \DateTimeImmutable $lastSeenAt, \DateTimeImmutable $expiresAt): ?TouchSessionFailure;

    #[\NoDiscard]
    public function delete(string $tokenHash): ?DeleteSessionFailure;

    /**
     * Deletes every session of the user.
     */
    #[\NoDiscard]
    public function deleteForUser(string $userId): ?DeleteUserSessionsFailure;
}
