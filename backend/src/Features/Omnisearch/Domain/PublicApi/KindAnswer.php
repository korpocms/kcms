<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * The results of one kind, how many match in all, and whether the kind
 * could not be searched. A kind the caller may not see is empty. scope is
 * the place all results lie in when the criteria name one.
 */
final readonly class KindAnswer
{
    /**
     * @param list<ResultView> $results
     */
    public function __construct(
        public ResultKind $kind,
        public array $results,
        public int $total,
        public bool $isUnavailable,
        public ?ResultTarget $scope = null,
    ) {}
}
