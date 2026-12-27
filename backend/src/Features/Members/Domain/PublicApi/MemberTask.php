<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * One open task of the caller's own profile data. addressIndex counts the
 * addresses of the profile from 0; it, addressLabel and addressText, as
 * street and house number, postcode and city, name the address to
 * confirm, and are null for other kinds; email names the e-mail address
 * to confirm.
 */
final readonly class MemberTask
{
    public function __construct(
        public MemberTaskKind $kind,
        public ?int $addressIndex = null,
        public ?string $addressLabel = null,
        public ?string $addressText = null,
        public ?string $email = null,
    ) {}
}
