<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * Database connection fields offered to the claimant of a development
 * release. There is never a password.
 */
final readonly class SuggestedDatabase
{
    public function __construct(
        public string $host,
        public int $port,
        public string $name,
        public string $user,
    ) {}
}
