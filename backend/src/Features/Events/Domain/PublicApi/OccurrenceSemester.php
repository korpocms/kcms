<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The semester of a month, in the form YYYY-MM: the one its 15th
 * belongs to.
 */
final readonly class OccurrenceSemester
{
    public function __construct(
        public string $month,
        public string $displayName,
    ) {}
}
