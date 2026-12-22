<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * A semester to filter events by, from its first to its last day, both
 * in the form YYYY-MM-DD.
 */
final readonly class SemesterChoice
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $startsOn,
        public string $endsOn,
    ) {}
}
