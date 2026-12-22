<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * Who receives a mail: an address and, if known, the person's name.
 */
final readonly class Recipient
{
    private function __construct(
        public string $address,
        public ?string $name,
    ) {}

    #[\NoDiscard]
    public static function parse(string $address, ?string $name = null): ParseRecipientFailure|self
    {
        if (false === filter_var($address, FILTER_VALIDATE_EMAIL)) {
            return ParseRecipientFailure::AddressInvalid;
        }
        if (null !== $name && 1 === preg_match('/[\x00-\x1F\x7F]/', $name)) {
            return ParseRecipientFailure::NameInvalid;
        }

        return new self($address, $name);
    }
}
