<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The work directory of an update could not be created.
 */
final readonly class WorkDirectoryFailure implements Failure
{
    public function __construct(public string $directory) {}
}
