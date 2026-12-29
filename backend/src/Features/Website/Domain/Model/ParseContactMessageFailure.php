<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * At least one value breaks its rule; every problem is named.
 */
final readonly class ParseContactMessageFailure implements Failure
{
    /**
     * @param non-empty-list<ContactMessageProblem> $problems
     */
    public function __construct(public array $problems) {}
}
