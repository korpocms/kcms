<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Files\Domain\Model\Node;

/**
 * A file or directory a search found, with the path of the directory it
 * lies in and how well it matched.
 */
final readonly class FileSearchHit
{
    /**
     * @param list<string>          $path       the names of the directories from the root down to its parent; empty for a root
     * @param list<array{int, int}> $highlights ranges of the name, as WordMatch gives them
     * @param string                $updatedBy  the name of the person who changed it last
     */
    public function __construct(
        public Node $node,
        public array $path,
        public Score $score,
        public array $highlights,
        public string $updatedBy,
    ) {}
}
