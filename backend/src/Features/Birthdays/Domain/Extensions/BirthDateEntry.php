<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\Extensions;

/**
 * A member's ID, display name, and day of birth of the form YYYY-MM-DD.
 */
final readonly class BirthDateEntry
{
    public function __construct(
        public string $memberId,
        public string $name,
        public string $birthDate,
    ) {}
}
