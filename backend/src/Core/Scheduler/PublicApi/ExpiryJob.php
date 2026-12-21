<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Scheduler\Internal\StoredTime;
use Psr\Log\LoggerInterface;

/**
 * The one job that deletes expired rows from every declared expiring
 * table (ADR 033), in small batches so that no statement holds locks for
 * long, and only as long as the budget lasts. The scheduler registers it
 * itself.
 */
final readonly class ExpiryJob implements Job
{
    public const string ID = 'core.expiry';

    public const int INTERVAL_SECONDS = 3600;

    public const int BATCH_SIZE = 500;

    /**
     * @param list<ExpiringTable> $tables
     */
    public function __construct(
        private Persistence $persistence,
        private Clock $clock,
        private LoggerInterface $logger,
        private array $tables,
    ) {}

    public function id(): string
    {
        return self::ID;
    }

    public function interval(): int
    {
        return self::INTERVAL_SECONDS;
    }

    public function run(TimeBudget $budget): JobResult
    {
        $now = StoredTime::toStored($this->clock->now()->getTimestamp());
        foreach ($this->tables as $table) {
            $deleted = 0;
            do {
                if ($budget->isExhausted()) {
                    $this->report($table, $deleted);

                    return JobResult::MoreWork;
                }
                $batch = $this->executeStatement(
                    sprintf('DELETE FROM %s WHERE %s <= ? LIMIT %d', $table->table, $table->expiryColumn, self::BATCH_SIZE),
                    [$now],
                );
                $deleted += $batch;
            } while (self::BATCH_SIZE === $batch);
            $this->report($table, $deleted);
        }

        return JobResult::Done;
    }

    private function report(ExpiringTable $table, int $deleted): void
    {
        if ($deleted > 0) {
            $this->logger->info('Expired rows deleted', ['table' => $table->table, 'rows' => $deleted]);
        }
    }

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 037): Core/Scheduler is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database statement failed: SQLSTATE %s, error %d.', $affected->sqlState ?? 'unknown', $affected->errorCode));
        }

        return $affected;
    }
}
