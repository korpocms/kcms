<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * A status a new member can start with.
 */
final readonly class StatusOption
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
