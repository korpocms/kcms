<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * A line under a result's title, as data: a text, a day YYYY-MM-DD, a
 * period "YYYY-MM-DD/YYYY-MM-DD" whose end is empty while open, or a flag
 * (left, died, discharged). Highlights are `[start, end)` ranges of a
 * text in UTF-16 code units; empty for the other types.
 */
final readonly class ResultDetail
{
    /**
     * @param list<array{int, int}> $highlights
     */
    public function __construct(
        public ResultDetailType $type,
        public string $value,
        public array $highlights = [],
    ) {}
}
