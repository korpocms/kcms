<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Psr\Log\LoggerInterface;
use Random\RandomException;

/**
 * The lock that allows one scheduler run at a time (ADR 033): a row in
 * core_scheduler_lock with the holder's token and an expiry. A runner
 * that dies leaves a stale lock, which the next runner takes over once it
 * has expired.
 */
final readonly class RunnerLock
{
    public const string TABLE = 'core_scheduler_lock';

    private const string NAME = 'runner';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    /**
     * Takes the lock if it is free or stale.
     *
     * @return AcquireLockFailure|string the token for release()
     */
    #[\NoDiscard]
    public function acquire(int $now, int $lifetimeSeconds): AcquireLockFailure|string
    {
        // The row normally comes from the migration; this recreates it.
        $created = $this->persistence->executeStatement(
            'INSERT IGNORE INTO '.self::TABLE.' (name, token, expires_at) VALUES (?, NULL, ?)',
            [self::NAME, StoredTime::toStored(0)],
        );
        if ($created instanceof ExecuteStatementFailure) {
            $this->logger->error('Runner lock not acquired', ['failure' => $created]);

            return AcquireLockFailure::DatabaseFailed;
        }

        try {
            $token = bin2hex(random_bytes(16));
        } catch (RandomException) {
            return AcquireLockFailure::RandomnessUnavailable;
        }
        $taken = $this->persistence->executeStatement(
            'UPDATE '.self::TABLE.' SET token = ?, expires_at = ? WHERE name = ? AND expires_at <= ?',
            [$token, StoredTime::toStored($now + $lifetimeSeconds), self::NAME, StoredTime::toStored($now)],
        );
        if ($taken instanceof ExecuteStatementFailure) {
            $this->logger->error('Runner lock not acquired', ['failure' => $taken]);

            return AcquireLockFailure::DatabaseFailed;
        }

        return 1 === $taken ? $token : AcquireLockFailure::HeldByAnotherRunner;
    }

    #[\NoDiscard]
    public function release(string $token): ?ReleaseLockFailure
    {
        $released = $this->persistence->executeStatement(
            'UPDATE '.self::TABLE.' SET token = NULL, expires_at = ? WHERE name = ? AND token = ?',
            [StoredTime::toStored(0), self::NAME, $token],
        );
        if ($released instanceof ExecuteStatementFailure) {
            $this->logger->error('Runner lock not released', ['failure' => $released]);

            return ReleaseLockFailure::DatabaseFailed;
        }

        return null;
    }
}
