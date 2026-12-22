<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Registration\Domain\Ports\BeginTransactionFailure;
use Kcms\Features\Registration\Domain\Ports\CommitTransactionFailure;
use Kcms\Features\Registration\Domain\Ports\Transaction;
use Psr\Log\LoggerInterface;

/**
 * A transaction on the installation's connection, which the entity
 * managers of all features share, so their writes in it are atomic.
 * Errors are logged here.
 */
final readonly class DoctrineTransaction implements Transaction
{
    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function begin(): ?BeginTransactionFailure
    {
        try {
            $this->persistence->connection()->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not begun', ['exception' => $e]);

            return BeginTransactionFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function commit(): ?CommitTransactionFailure
    {
        try {
            $this->persistence->connection()->commit();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not committed', ['exception' => $e]);

            return CommitTransactionFailure::DatabaseFailed;
        }

        return null;
    }

    public function rollBack(): void
    {
        $connection = $this->persistence->connection();
        if (!$connection->isTransactionActive()) {
            return;
        }

        try {
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not rolled back', ['exception' => $e]);
        }
    }
}
