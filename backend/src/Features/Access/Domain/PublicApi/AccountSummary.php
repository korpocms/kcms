<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * An account without its groups and permissions.
 */
final readonly class AccountSummary
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $email,
    ) {}
}
