<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * Connection fields offered to the claimant of a development release,
 * without the password.
 */
final readonly class DatabaseSuggestion
{
    public function __construct(
        public string $host,
        public int $port,
        public string $name,
        public string $user,
    ) {}
}
