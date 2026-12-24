<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\TextMatching\PublicApi\Score;

/**
 * A semester a search found. The days are in the form YYYY-MM-DD; the
 * end is null for the newest semester. The score says how well the name
 * matched the words (ADR 044), null when the query has none. Highlights
 * are `[start, end)` ranges in the display name, in UTF-16 code units.
 */
final readonly class SemesterHit
{
    /**
     * @param list<array{int, int}> $highlights
     */
    public function __construct(
        public string $id,
        public string $displayName,
        public string $startsOn,
        public ?string $endsOn,
        public ?Score $score,
        public array $highlights,
    ) {}
}
