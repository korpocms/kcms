<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * The results a source found for one kind, how many match in all, and
 * the place they all lie in when the criteria name one, such as the
 * folder of ordner:, which the view of every result opens.
 */
final readonly class SearchHits
{
    /**
     * @param list<SearchHit> $hits
     */
    public function __construct(
        public array $hits,
        public int $total,
        public ?Target $scope = null,
    ) {}
}
