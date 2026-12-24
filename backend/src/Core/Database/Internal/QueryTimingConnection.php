<?php

declare(strict_types=1);

namespace Kcms\Core\Database\Internal;

use Doctrine\DBAL\Driver\Connection;
use Doctrine\DBAL\Driver\Middleware\AbstractConnectionMiddleware;
use Doctrine\DBAL\Driver\Result;
use Doctrine\DBAL\Driver\Statement;
use Kcms\Core\Performance\PublicApi\QueryTimer;

/**
 * Times the statements a connection runs directly and wraps its prepared
 * statements, which are timed when they execute. Preparing alone sends
 * no statement to run, so it is not counted.
 */
final class QueryTimingConnection extends AbstractConnectionMiddleware
{
    public function __construct(Connection $connection, private readonly QueryTimer $timer)
    {
        parent::__construct($connection);
    }

    public function prepare(string $sql): Statement
    {
        return new QueryTimingStatement(parent::prepare($sql), $this->timer);
    }

    public function query(string $sql): Result
    {
        $start = hrtime(true);

        try {
            return parent::query($sql);
        } finally {
            $this->timer->addQuery(hrtime(true) - $start);
        }
    }

    public function exec(string $sql): int|string
    {
        $start = hrtime(true);

        try {
            return parent::exec($sql);
        } finally {
            $this->timer->addQuery(hrtime(true) - $start);
        }
    }
}
