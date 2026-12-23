<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * One kind to search and its criteria; several criteria are alternatives
 * (OR) whose results are combined.
 */
final readonly class KindQuery
{
    /**
     * @param list<QueryCriteria> $criteria
     */
    public function __construct(
        public ResultKind $kind,
        public array $criteria,
    ) {}
}
