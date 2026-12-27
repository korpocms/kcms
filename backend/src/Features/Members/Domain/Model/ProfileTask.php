<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * One open task of a member's own profile data; addressIndex, counted
 * from 0, addressLabel and addressText name the address to confirm, the
 * text as street and house number, postcode and city; email names the
 * e-mail address to confirm.
 */
final readonly class ProfileTask
{
    public function __construct(
        public ProfileTaskKind $kind,
        public ?int $addressIndex = null,
        public ?string $addressLabel = null,
        public ?string $addressText = null,
        public ?string $email = null,
    ) {}
}
