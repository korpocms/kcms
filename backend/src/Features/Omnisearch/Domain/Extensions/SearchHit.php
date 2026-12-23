<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

use Kcms\Core\TextMatching\PublicApi\Score;

/**
 * A result of a source. Highlights are `[start, end)` ranges of the
 * title in UTF-16 code units, as JavaScript indexes strings.
 */
final readonly class SearchHit
{
    /**
     * @param list<SearchDetail>    $details
     * @param list<array{int, int}> $highlights
     */
    public function __construct(
        public Kind $kind,
        public string $title,
        public array $details,
        public array $highlights,
        public Score $score,
        public Target $target,
    ) {}
}
