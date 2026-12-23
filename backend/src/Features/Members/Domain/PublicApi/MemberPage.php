<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A page of the members a search found, with how many it found in all.
 */
final readonly class MemberPage
{
    /**
     * @param list<MemberHit> $members
     */
    public function __construct(
        public array $members,
        public int $total,
    ) {}
}
