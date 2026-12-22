<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Model;

/**
 * A member's link to the Leibbursch, null without one, and the links of
 * the Leibfüchse to the member, oldest first.
 */
final readonly class Family
{
    /**
     * @param list<LeibburschLink> $leibfuechse
     */
    public function __construct(
        public ?LeibburschLink $leibbursch,
        public array $leibfuechse,
    ) {}
}
