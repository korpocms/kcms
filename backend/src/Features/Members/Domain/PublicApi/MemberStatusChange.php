<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member got a status on a day of the form YYYY-MM-DD. statusRank is
 * the place of the status in the configured order, 0 first.
 */
final readonly class MemberStatusChange
{
    public function __construct(
        public string $memberId,
        public string $memberName,
        public string $statusName,
        public int $statusRank,
        public string $since,
    ) {}
}
