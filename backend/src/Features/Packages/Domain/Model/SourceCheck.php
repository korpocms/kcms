<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The last update check of a source: when it ran and whether its index was
 * unreachable or rejected.
 */
final readonly class SourceCheck
{
    public function __construct(
        public \DateTimeImmutable $at,
        public bool $failed,
    ) {}
}
