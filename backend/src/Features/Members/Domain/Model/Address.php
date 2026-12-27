<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * One of up to four addresses of a member, split into the parts that
 * geocoders return. label is free text, such as Heimatanschrift;
 * country is its name, such as Deutschland. confirmedOn is the day the
 * member last confirmed or changed it, YYYY-MM-DD, null if never.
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
        public ?string $confirmedOn = null,
    ) {}

    /**
     * Whether both describe the same place, whenever they were confirmed.
     */
    public function sameAs(self $other): bool
    {
        return [$this->label, $this->supplement, $this->street, $this->houseNumber, $this->postcode, $this->city, $this->region, $this->country, $this->latitude, $this->longitude]
            === [$other->label, $other->supplement, $other->street, $other->houseNumber, $other->postcode, $other->city, $other->region, $other->country, $other->latitude, $other->longitude];
    }
}
