<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

/**
 * A member's ID, display name, and the days the membership began, ended
 * by leaving, and ended by death, each YYYY-MM-DD or null.
 */
final readonly class DirectoryMembership
{
    public function __construct(
        public string $id,
        public string $name,
        public ?string $joinedOn,
        public ?string $leftAt,
        public ?string $diedAt,
    ) {}
}
