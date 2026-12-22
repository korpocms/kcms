<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Features\Installation\Domain\Model\SchemaStep;

/**
 * The database refused the connection, or a step of the schema test for
 * another reason than missing rights.
 */
final readonly class DatabaseConnectionFailed implements ConfigureDatabaseFailure
{
    /**
     * @param null|SchemaStep $step          the failed step of the schema test; null if connecting failed
     * @param string          $serverMessage the error the database driver reported, for the claimant
     */
    public function __construct(
        public ?SchemaStep $step,
        public string $serverMessage,
    ) {}
}
