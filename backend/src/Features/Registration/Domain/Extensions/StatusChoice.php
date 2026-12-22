<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * A status a new member can start with.
 */
final readonly class StatusChoice
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
