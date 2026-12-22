<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * A membership status, such as Fux or Alter Herr.
 */
final readonly class MemberStatus
{
    public function __construct(
        public string $id,
        public string $displayName,
        public int $sortOrder,
    ) {}
}
