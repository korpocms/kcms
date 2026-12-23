<?php

declare(strict_types=1);

namespace Kcms\Core\Database\Internal;

use Doctrine\DBAL\Driver\Middleware\AbstractStatementMiddleware;
use Doctrine\DBAL\Driver\Result;
use Doctrine\DBAL\Driver\Statement;
use Kcms\Core\Performance\PublicApi\QueryTimer;

/**
 * Times each execution of a prepared statement.
 */
final class QueryTimingStatement extends AbstractStatementMiddleware
{
    public function __construct(Statement $statement, private readonly QueryTimer $timer)
    {
        parent::__construct($statement);
    }

    public function execute(): Result
    {
        $start = hrtime(true);

        try {
            return parent::execute();
        } finally {
            $this->timer->addQuery(hrtime(true) - $start);
        }
    }
}
