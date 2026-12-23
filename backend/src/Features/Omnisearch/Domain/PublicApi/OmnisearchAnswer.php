<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * What the global search found: the best result of all kinds, the
 * results of each kind ordered by their best result, and results related
 * to the best one, such as the latest Chargen of a member.
 */
final readonly class OmnisearchAnswer
{
    /**
     * @param list<KindAnswer> $kinds
     * @param list<ResultView> $related
     */
    public function __construct(
        public ?ResultView $best,
        public array $kinds,
        public array $related,
    ) {}
}
