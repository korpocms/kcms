<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\PublicApi;

/**
 * A member turns age on a day of the form YYYY-MM-DD.
 */
final readonly class BirthdayView
{
    public function __construct(
        public string $memberId,
        public string $name,
        public string $date,
        public int $age,
    ) {}
}
