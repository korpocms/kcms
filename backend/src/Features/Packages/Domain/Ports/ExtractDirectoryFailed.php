<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The target directory, or a directory in it, could not be prepared.
 */
final readonly class ExtractDirectoryFailed implements ExtractPackageFailure
{
    public function __construct(
        public ExtractDirectoryProblem $problem,
        public string $directory,
    ) {}
}
