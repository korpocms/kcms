<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * One of up to four addresses of a member, split into the parts that
 * geocoders return. label is free text, such as Heimatanschrift;
 * country is its name, such as Deutschland.
 */
final readonly class Address
{
    public function __construct(
        public string $label,
        public ?string $supplement,
        public string $street,
        public ?string $houseNumber,
        public string $postcode,
        public string $city,
        public ?string $region,
        public string $country,
        public ?float $latitude,
        public ?float $longitude,
    ) {}
}
