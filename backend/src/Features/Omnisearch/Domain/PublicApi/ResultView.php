<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

use Kcms\Core\TextMatching\PublicApi\Score;

/**
 * A search result. Highlights are `[start, end)` ranges of the title in
 * UTF-16 code units.
 */
final readonly class ResultView
{
    /**
     * @param list<ResultDetail>    $details
     * @param list<array{int, int}> $highlights
     */
    public function __construct(
        public ResultKind $kind,
        public string $title,
        public array $details,
        public array $highlights,
        public Score $score,
        public ResultTarget $target,
    ) {}
}
