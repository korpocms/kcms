<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A membership status.
 */
final readonly class StatusView
{
    public function __construct(
        public string $id,
        public string $displayName,
        public int $sortOrder,
        public bool $isMember,
    ) {}
}
