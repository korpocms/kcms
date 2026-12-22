<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

/**
 * A member who counts as a member today, with the addresses a circular
 * can reach them at.
 */
final readonly class AudienceMember
{
    /**
     * @param string  $name           the first and last name
     * @param ?string $statusId       the status on today's date, null without one
     * @param ?string $profileAddress the e-mail address of the profile's contact section
     * @param ?string $loginAddress   the login address of the linked account
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?string $statusId,
        public ?string $profileAddress,
        public ?string $loginAddress,
    ) {}
}
