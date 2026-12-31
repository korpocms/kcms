<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The last update check: when it ran and whether it failed.
 */
final readonly class LastUpdateCheck
{
    public function __construct(
        public \DateTimeImmutable $at,
        public bool $failed,
    ) {}
}
