<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Features\Files\Domain\Model\Access;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodePath;

/**
 * The nodes of a directory, or the roots, that the principal may see.
 */
final readonly class Listing
{
    /**
     * @param null|NodePath $directory the directory with its ancestors; null for the roots
     * @param Access        $access    the principal's access to the directory, or to the level of the roots
     * @param list<Node>    $entries   in no particular order
     */
    public function __construct(
        public ?NodePath $directory,
        public Access $access,
        public array $entries,
    ) {}
}
