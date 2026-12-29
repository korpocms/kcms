<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The blocks break the rules of their definitions.
 */
final readonly class BlocksInvalid implements Failure
{
    /**
     * @param non-empty-list<BlockProblem> $problems
     */
    public function __construct(public array $problems) {}
}
