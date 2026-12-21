<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * A path or value of the release was refused, or a file of it could not
 * be put in place.
 */
final readonly class ReleaseFileFailed implements SwitchReleaseFailure
{
    /**
     * @param string $subject the path or release ID the problem is about
     */
    public function __construct(
        public ReleaseFileProblem $problem,
        public string $subject,
    ) {}
}
