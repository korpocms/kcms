<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\Persistence;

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

    public function __construct(private Persistence $persistence) {}

    /**
     * Takes the lock if it is free or stale.
     *
     * @return null|string the token for release(), or null if another runner holds the lock
     */
    public function acquire(int $now, int $lifetimeSeconds): ?string
    {
        // The row normally comes from the migration; this recreates it.
        $this->executeStatement(
            'INSERT IGNORE INTO '.self::TABLE.' (name, token, expires_at) VALUES (?, NULL, ?)',
            [self::NAME, StoredTime::toStored(0)],
        );
        $token = bin2hex(random_bytes(16));
        $taken = $this->executeStatement(
            'UPDATE '.self::TABLE.' SET token = ?, expires_at = ? WHERE name = ? AND expires_at <= ?',
            [$token, StoredTime::toStored($now + $lifetimeSeconds), self::NAME, StoredTime::toStored($now)],
        );

        return 1 === $taken ? $token : null;
    }

    public function release(string $token): void
    {
        $this->executeStatement(
            'UPDATE '.self::TABLE.' SET token = NULL, expires_at = ? WHERE name = ? AND token = ?',
            [StoredTime::toStored(0), self::NAME, $token],
        );
    }

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 036): Core/Scheduler is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database statement failed: SQLSTATE %s, error %d.', $affected->sqlState ?? 'unknown', $affected->errorCode));
        }

        return $affected;
    }
}
