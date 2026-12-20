<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\Model;

final readonly class Member
{
    public function __construct(
        public string $name,
        // Allowed: classes outside the project namespace.
        public \DateTimeImmutable $joinedAt,
    ) {}
}
