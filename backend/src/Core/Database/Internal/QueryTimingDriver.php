<?php

declare(strict_types=1);

namespace Kcms\Core\Database\Internal;

use Doctrine\DBAL\Driver;
use Doctrine\DBAL\Driver\Connection;
use Doctrine\DBAL\Driver\Middleware\AbstractDriverMiddleware;
use Kcms\Core\Performance\PublicApi\QueryTimer;

/**
 * Wraps the connections of the driver so their statements are timed.
 */
final class QueryTimingDriver extends AbstractDriverMiddleware
{
    public function __construct(Driver $driver, private readonly QueryTimer $timer)
    {
        parent::__construct($driver);
    }

    public function connect(#[\SensitiveParameter] array $params): Connection
    {
        return new QueryTimingConnection(parent::connect($params), $this->timer);
    }
}
