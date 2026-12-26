<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A current member as an entry of an address book. A member without any
 * contact data has only names.
 */
final readonly class ContactView
{
    /**
     * @param ?string               $email     null without one, like mobile, phone, and nickname
     * @param ?string               $status    the name of today's status, null without one
     * @param list<AddressView>     $addresses at most four, in their order
     * @param ?PhotoView            $photo     the square photo, null without one
     * @param list<RelatedNameView> $related   other contacts, by their full name
     */
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        public ?string $email,
        public ?string $mobile,
        public ?string $phone,
        public ?string $nickname,
        public ?string $status,
        public array $addresses,
        public ?PhotoView $photo,
        public array $related = [],
    ) {}
}
