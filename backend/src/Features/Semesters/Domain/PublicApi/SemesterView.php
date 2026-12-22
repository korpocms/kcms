<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A semester from its first day, in the form YYYY-MM-DD, until the next
 * semester starts.
 */
final readonly class SemesterView
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $startsOn,
    ) {}
}
