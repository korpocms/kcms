<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * What a member's profile shows besides the name and status: birthDate
 * is YYYY-MM-DD, vita is Markdown, photoType the media type of the stored
 * photo or null without one. emailConfirmedOn is the day the member last
 * confirmed or changed the e-mail address, YYYY-MM-DD, null if never;
 * createdOn the day the member was recorded, only read, never saved.
 */
final readonly class ProfileData
{
    /**
     * @param list<Address> $addresses at most four, in their order
     */
    public function __construct(
        public ?string $nickname,
        public ?string $birthDate,
        public ?string $birthPlace,
        public ?string $vita,
        public ?string $email,
        public ?string $mobile,
        public ?string $phone,
        public array $addresses,
        public ?string $photoType = null,
        public ?string $emailConfirmedOn = null,
        public ?string $createdOn = null,
    ) {}
}
