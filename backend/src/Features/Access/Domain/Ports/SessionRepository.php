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
    public function add(Session $session): void;

    public function unexpired(string $tokenHash, \DateTimeImmutable $now): ?Session;

    public function touch(string $tokenHash, \DateTimeImmutable $lastSeenAt, \DateTimeImmutable $expiresAt): void;

    public function delete(string $tokenHash): void;
}
