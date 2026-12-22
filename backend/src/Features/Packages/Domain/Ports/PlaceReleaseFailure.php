<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the staged release could not be placed in its version directory.
 */
final readonly class PlaceReleaseFailure implements Failure
{
    /**
     * @param string $directory the directory the problem is about
     */
    public function __construct(
        public PlaceReleaseProblem $problem,
        public string $directory,
    ) {}
}
