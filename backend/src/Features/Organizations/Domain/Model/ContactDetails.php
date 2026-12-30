<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * How to reach an organization (PRD 015): its address with the Zusatz,
 * which often names the spokesperson of an Ortszirkel, its phone number,
 * and its e-mail address. Each part is null where none is stored.
 */
final readonly class ContactDetails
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
