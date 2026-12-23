<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * What to search one kind for (ADR 042): every word, phrase, filter, and
 * date must match, no excluded word or phrase may. Words and phrases
 * together are at most MAX_TEXTS.
 */
final readonly class QueryCriteria
{
    public const int MAX_TEXTS = 10;

    /**
     * @param list<string>      $words
     * @param list<string>      $phrases
     * @param list<string>      $excluded words and phrases
     * @param list<QueryFilter> $filters
     * @param list<QueryDate>   $dates
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $filters = [],
        public array $dates = [],
        public ?QuerySort $sort = null,
    ) {}
}
