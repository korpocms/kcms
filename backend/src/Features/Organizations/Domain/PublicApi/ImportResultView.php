<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * What an import did: how many organizations it added, changed, and took
 * over, and the colours it added to the palette without a drawing colour.
 */
final readonly class ImportResultView
{
    /**
     * @param list<string> $coloursAdded
     */
    public function __construct(
        public int $added,
        public int $changed,
        public int $takenOver,
        public array $coloursAdded,
    ) {}
}
