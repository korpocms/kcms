<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A condition on a node's name: it matches one of the `LIKE` patterns,
 * or, negated, none of them.
 */
final readonly class NameCondition
{
    /**
     * @param list<string> $patterns escaped `LIKE` patterns (LikePatterns)
     */
    public function __construct(
        public array $patterns,
        public bool $negated = false,
    ) {}
}
