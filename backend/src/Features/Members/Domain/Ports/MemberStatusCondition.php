<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

/**
 * The statuses a searched member has today: one of the IDs, or none at
 * all with none. Negated, the member has none of them.
 */
final readonly class MemberStatusCondition
{
    /**
     * @param list<string> $ids
     */
    public function __construct(
        public array $ids,
        public bool $none,
        public bool $negated,
    ) {}
}
