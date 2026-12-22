<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * What a member's profile shows besides the name and status: birthDate
 * is YYYY-MM-DD, vita is Markdown, photoType the media type of the stored
 * photo or null without one.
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
    ) {}
}
