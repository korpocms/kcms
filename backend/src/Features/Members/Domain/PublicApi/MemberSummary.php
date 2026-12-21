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
    ) {}
}
