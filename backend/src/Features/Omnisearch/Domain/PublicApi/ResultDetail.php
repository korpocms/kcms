<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * A line under a result's title, as data: a text, a day YYYY-MM-DD, a
 * period "YYYY-MM-DD/YYYY-MM-DD" whose end is empty while open, or a flag
 * (left, died, discharged).
 */
final readonly class ResultDetail
{
    public function __construct(
        public ResultDetailType $type,
        public string $value,
    ) {}
}
