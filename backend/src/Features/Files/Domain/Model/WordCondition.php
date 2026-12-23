<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * One search word (ADR 044): a node matches if its name matches one of
 * the patterns or its parent is one of the directories whose path
 * matches the word.
 */
final readonly class WordCondition
{
    /**
     * @param list<string> $patterns  escaped `LIKE` patterns for the name (LikePatterns)
     * @param list<string> $parentIds the directories whose path matches the word
     */
    public function __construct(
        public array $patterns,
        public array $parentIds,
    ) {}
}
