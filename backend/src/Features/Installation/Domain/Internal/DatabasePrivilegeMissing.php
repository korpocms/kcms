<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Features\Installation\Domain\Model\SchemaStep;

/**
 * The database user connects, but may not make a schema change the
 * migrations need.
 */
final readonly class DatabasePrivilegeMissing implements ConfigureDatabaseFailure
{
    /**
     * @param string $serverMessage the error the database driver reported, for the claimant
     */
    public function __construct(
        public SchemaStep $step,
        public string $serverMessage,
    ) {}
}
