<?php

declare(strict_types=1);

namespace Kcms\Core\Database\Internal;

use Doctrine\DBAL\Driver;
use Doctrine\DBAL\Driver\Middleware;
use Kcms\Core\Performance\PublicApi\QueryTimer;

/**
 * The DBAL middleware that times every statement and reports its duration
 * to the query timer (ADR 045). It never keeps the SQL text or the
 * parameters.
 */
final readonly class QueryTimingMiddleware implements Middleware
{
    public function __construct(private QueryTimer $timer) {}

    public function wrap(Driver $driver): Driver
    {
        return new QueryTimingDriver($driver, $this->timer);
    }
}
