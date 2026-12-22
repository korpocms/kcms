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
     * The unexpired failed logins of the subject.
     *
     * @param string $subjectHash SHA-256 of the account or client address, never the value itself
     */
    #[\NoDiscard]
    public function failedLogins(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $now): FailedLogins|FailedLoginsFailure;

    #[\NoDiscard]
    public function addFailedLogin(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $failedAt, \DateTimeImmutable $expiresAt): ?AddFailedLoginFailure;

    #[\NoDiscard]
    public function clearFailedLogins(LoginAttemptKind $kind, string $subjectHash): ?ClearFailedLoginsFailure;
}
