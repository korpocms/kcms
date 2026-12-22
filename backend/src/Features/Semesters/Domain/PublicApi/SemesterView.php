<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A semester from its first to its last day, both in the form YYYY-MM-DD.
 * It lasts until the next semester starts, so its end is derived: null
 * for the newest semester, which is open.
 */
final readonly class SemesterView
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $startsOn,
        public ?string $endsOn,
    ) {}
}
