<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member got a status on a day of the form YYYY-MM-DD.
 */
final readonly class MemberStatusChange
{
    public function __construct(
        public string $memberId,
        public string $memberName,
        public string $statusName,
        public string $since,
    ) {}
}
