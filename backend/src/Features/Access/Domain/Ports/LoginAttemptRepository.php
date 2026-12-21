<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\FailedLogins;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;

/**
 * Failed logins are expiring rows (ADR 033): reads ignore expired rows.
 */
interface LoginAttemptRepository
{
    /**
     * @param string $subjectHash SHA-256 of the account or client address, never the value itself
     */
    public function unexpiredFailures(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $now): FailedLogins;

    public function addFailure(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $failedAt, \DateTimeImmutable $expiresAt): void;

    public function clear(LoginAttemptKind $kind, string $subjectHash): void;
}
