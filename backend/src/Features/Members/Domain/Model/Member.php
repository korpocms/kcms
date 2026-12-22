<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * A person of the association (PRD 005).
 */
final readonly class Member
{
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        /** The account linked to the member, if any. */
        public ?string $userRef = null,
        /** The day the member left, YYYY-MM-DD, if they did. */
        public ?string $leftAt = null,
        /** The day the member died, YYYY-MM-DD, if they did. */
        public ?string $diedAt = null,
        /** The day of the first status change, YYYY-MM-DD, if any; set only when read. */
        public ?string $joinedOn = null,
        /** The Spitzname, if any. */
        public ?string $nickname = null,
        /** Whether a photo is stored for the member. */
        public bool $hasPhoto = false,
    ) {}

    /**
     * Whether the member had left or died by the day, so no longer counts
     * as a member, whatever the status.
     */
    public function isFormerOn(string $day): bool
    {
        return (null !== $this->leftAt && $this->leftAt <= $day) || (null !== $this->diedAt && $this->diedAt <= $day);
    }
}
