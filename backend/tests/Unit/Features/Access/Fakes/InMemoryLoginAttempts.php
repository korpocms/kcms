<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\FailedLogins;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Ports\LoginAttemptRepository;

final class InMemoryLoginAttempts implements LoginAttemptRepository
{
    /** @var list<array{kind: LoginAttemptKind, subject: string, failedAt: \DateTimeImmutable, expiresAt: \DateTimeImmutable}> */
    public array $failures = [];

    public function unexpiredFailures(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $now): FailedLogins
    {
        $matching = array_values(array_filter(
            $this->failures,
            static fn (array $failure): bool => $failure['kind'] === $kind && $failure['subject'] === $subjectHash && $failure['expiresAt'] > $now,
        ));
        $last = [] === $matching ? null : max(array_map(static fn (array $failure): \DateTimeImmutable => $failure['failedAt'], $matching));

        return new FailedLogins(count($matching), $last);
    }

    public function addFailure(LoginAttemptKind $kind, string $subjectHash, \DateTimeImmutable $failedAt, \DateTimeImmutable $expiresAt): void
    {
        $this->failures[] = ['kind' => $kind, 'subject' => $subjectHash, 'failedAt' => $failedAt, 'expiresAt' => $expiresAt];
    }

    public function clear(LoginAttemptKind $kind, string $subjectHash): void
    {
        $this->failures = array_values(array_filter(
            $this->failures,
            static fn (array $failure): bool => !($failure['kind'] === $kind && $failure['subject'] === $subjectHash),
        ));
    }

    public function count(LoginAttemptKind $kind): int
    {
        return count(array_filter($this->failures, static fn (array $failure): bool => $failure['kind'] === $kind));
    }
}
