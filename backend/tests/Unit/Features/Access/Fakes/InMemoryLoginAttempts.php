<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\FailedLogins;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Ports\AddFailedLoginFailure;
use Kcms\Features\Access\Domain\Ports\ClearFailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\FailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\LoginAttemptRepository;

final class InMemoryLoginAttempts implements LoginAttemptRepository
{
    /** @var list<array{kind: LoginAttemptKind, subject: string, failedAt: \DateTimeImmutable, expiresAt: \DateTimeImmutable}> */
    public array $failures = [];

    /** While true, every call fails as if the database were unreachable. */
    public bool $unavailable = false;

    public function failedLogins(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $now): FailedLogins|FailedLoginsFailure
    {
        if ($this->unavailable) {
            return FailedLoginsFailure::DatabaseFailed;
        }
        $matching = array_values(array_filter(
            $this->failures,
            static fn (array $failure): bool => $failure['kind'] === $kind && $failure['subject'] === $subjectHash && $failure['expiresAt'] > $now,
        ));
        $last = [] === $matching ? null : max(array_map(static fn (array $failure): \DateTimeImmutable => $failure['failedAt'], $matching));

        return new FailedLogins(count($matching), $last);
    }

    public function addFailedLogin(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $failedAt, \DateTimeImmutable $expiresAt): ?AddFailedLoginFailure
    {
        if ($this->unavailable) {
            return AddFailedLoginFailure::DatabaseFailed;
        }
        $this->failures[] = ['kind' => $kind, 'subject' => $subjectHash, 'failedAt' => $failedAt, 'expiresAt' => $expiresAt];

        return null;
    }

    public function clearFailedLogins(LoginAttemptKind $kind, string $subjectHash): ?ClearFailedLoginsFailure
    {
        if ($this->unavailable) {
            return ClearFailedLoginsFailure::DatabaseFailed;
        }
        $this->failures = array_values(array_filter(
            $this->failures,
            static fn (array $failure): bool => !($failure['kind'] === $kind && $failure['subject'] === $subjectHash),
        ));

        return null;
    }

    public function count(LoginAttemptKind $kind): int
    {
        return count(array_filter($this->failures, static fn (array $failure): bool => $failure['kind'] === $kind));
    }
}
