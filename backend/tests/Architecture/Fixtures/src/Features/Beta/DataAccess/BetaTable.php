<?php

declare(strict_types=1);

namespace Kcms\Features\Beta\DataAccess;

use Doctrine\DBAL\Connection;

// Allowed: a feature DataAccess layer uses Doctrine.
final readonly class BetaTable
{
    public function __construct(public Connection $connection) {}
}
