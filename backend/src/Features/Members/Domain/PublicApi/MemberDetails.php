<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member with its status changes, oldest first.
 */
final readonly class MemberDetails
{
    /**
     * @param list<StatusChangeView> $statusChanges
     */
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        public array $statusChanges,
        /** The account linked to the member, if any. */
        public ?string $accountId,
        /** Whether the caller may record, correct, and remove status changes. */
        public bool $canManageStatusChanges = false,
        /** The day the member left, YYYY-MM-DD, if they did. */
        public ?string $leftAt = null,
        /** The day the member died, YYYY-MM-DD, if they did. */
        public ?string $diedAt = null,
    ) {}
}
