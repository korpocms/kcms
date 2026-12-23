<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * The days from the first to the last, both included, YYYY-MM-DD, of the
 * date the field names. Either end may be open (null).
 */
final readonly class QueryDate
{
    public function __construct(
        public QueryDateField $field,
        public ?string $from = null,
        public ?string $to = null,
    ) {}
}
