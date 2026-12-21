<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\DataAccess;

use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Features\Installation\Domain\Model\SchemaStep;

/**
 * A step of the schema test failed.
 */
final readonly class RunSchemaProbeFailure implements Failure
{
    /**
     * @param bool   $privilegeMissing whether the database user lacks a right, rather than the database failing
     * @param string $serverMessage    the error the database driver reported
     */
    public function __construct(
        public SchemaStep $step,
        public bool $privilegeMissing,
        public string $serverMessage,
    ) {}
}
