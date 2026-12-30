<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

/**
 * What an import did: how many organizations it added, changed, and took
 * over, and the colours it added to the palette, as the file first spells
 * them.
 */
final readonly class ImportSummary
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
