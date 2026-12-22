<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

// Allowed: a final readonly variant with typed data.
final readonly class ItemLocked implements FindItemFailure
{
    public function __construct(public int $lockedUntil) {}
}
