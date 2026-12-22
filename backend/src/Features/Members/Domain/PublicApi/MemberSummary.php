<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member with the ID of the status in effect today, or null.
 */
final readonly class MemberSummary
{
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        public ?string $currentStatusId,
        /** The day the member left, YYYY-MM-DD, if they did. */
        public ?string $leftAt = null,
        /** The day the member died, YYYY-MM-DD, if they did. */
        public ?string $diedAt = null,
    ) {}
}
