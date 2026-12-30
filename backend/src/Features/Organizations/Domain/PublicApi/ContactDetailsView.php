<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * How to reach an organization: its address with the Zusatz, its phone
 * number, and its e-mail address, each null where none is stored.
 */
final readonly class ContactDetailsView
{
    public function __construct(
        public ?string $addressExtra,
        public ?string $street,
        public ?string $postalCode,
        public ?string $locality,
        public ?string $phone,
        public ?string $email,
    ) {}
}
