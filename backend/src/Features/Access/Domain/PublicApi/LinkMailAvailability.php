<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Whether password links can be mailed now, and if not, why.
 */
final readonly class LinkMailAvailability
{
    /**
     * @param null|LinkMailProblem $problem null while links can be mailed; never NotDelivered
     */
    public function __construct(public ?LinkMailProblem $problem) {}
}
