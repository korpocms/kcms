<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

/**
 * A page of the members a search found, with how many it found in all.
 */
final readonly class FoundMembers
{
    /**
     * @param list<FoundMember> $members
     */
    public function __construct(
        public array $members,
        public int $total,
    ) {}
}
