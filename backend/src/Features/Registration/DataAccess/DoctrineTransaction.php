<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Registration\Domain\Ports\Transaction;

/**
 * A transaction on the installation's connection, which the entity
 * managers of all features share, so their writes in it are atomic.
 */
final readonly class DoctrineTransaction implements Transaction
{
    public function __construct(private Persistence $persistence) {}

    public function run(\Closure $work): mixed
    {
        return $this->persistence->connection()->transactional(static fn (): mixed => $work());
    }
}
