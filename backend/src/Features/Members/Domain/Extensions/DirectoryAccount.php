<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * An account a member can be linked to.
 */
final readonly class DirectoryAccount
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $email,
    ) {}
}
