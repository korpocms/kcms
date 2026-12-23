<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * Searches one or more kinds of results for the global search (PRD 011,
 * ADR 043). App implements one source per feature on top of its facade;
 * the feature decides what the caller may see, so a source returns only
 * visible records and counts only those.
 */
interface SearchSource
{
    /**
     * The kinds this source searches.
     *
     * @return list<Kind>
     */
    public function kinds(): array;

    /**
     * The canonical names of the filters the source understands for a
     * kind, such as "status" or "folder" (ADR 042).
     *
     * @return list<string>
     */
    public function filters(Kind $kind): array;

    /**
     * Up to limit results of the kind that match the criteria, best first
     * unless the criteria sort by a field, and how many match in all.
     */
    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits|SearchSourceFailure;

    /**
     * Up to limit results related to a result of any source, such as the
     * latest Chargen of a member; empty when the source knows none.
     *
     * @return list<SearchHit>|RelatedFailure
     */
    #[\NoDiscard]
    public function related(SearchHit $of, int $limit): array|RelatedFailure;
}
