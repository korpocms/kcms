<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * The names and contact data of a member, for address books.
 */
final readonly class Contact
{
    /**
     * @param ?string       $email     null without one, like mobile, phone, and nickname
     * @param ?string       $status    the name of the status on the day, null without one
     * @param list<Address> $addresses at most four, in their order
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
        public bool $hasPhoto,
    ) {}
}
