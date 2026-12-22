<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member was born on a day of the form YYYY-MM-DD.
 */
final readonly class MemberBirthDate
{
    public function __construct(
        public string $memberId,
        public string $name,
        public string $birthDate,
    ) {}
}
