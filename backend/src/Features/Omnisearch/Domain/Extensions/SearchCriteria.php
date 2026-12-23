<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * What to search one kind for (ADR 042): every word, phrase, filter, and
 * date must match, no excluded word or phrase may. Several values of one
 * filter mean OR, two filters AND. The sort is null for the default.
 */
final readonly class SearchCriteria
{
    /**
     * @param list<string>       $words
     * @param list<string>       $phrases
     * @param list<string>       $excluded words and phrases
     * @param list<SearchFilter> $filters
     * @param list<DateRange>    $dates
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $filters = [],
        public array $dates = [],
        public ?SearchSort $sort = null,
    ) {}
}
