<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member who counts as a member today, with what a mail to the member
 * needs (PRD 010).
 */
final readonly class CurrentMember
{
    /**
     * @param string  $name     the first and last name
     * @param ?string $statusId the status on today's date, null without one
     * @param ?string $email    the contact address of the profile, null without one
     * @param ?string $userRef  the linked account, null without one
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?string $statusId,
        public ?string $email,
        public ?string $userRef,
    ) {}
}
