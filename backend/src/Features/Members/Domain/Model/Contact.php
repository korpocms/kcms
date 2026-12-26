<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * The names and contact data of a member, for address books.
 */
final readonly class Contact
{
    /**
     * @param ?string       $email     null without one, like mobile and phone
     * @param list<Address> $addresses at most four, in their order
     * @param ?string       $statusId  the status on the day, null without one, like statusName
     */
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        public ?string $email,
        public ?string $mobile,
        public ?string $phone,
        public array $addresses,
        public ?string $statusId,
        public ?string $statusName,
        public bool $hasPhoto,
    ) {}
}
