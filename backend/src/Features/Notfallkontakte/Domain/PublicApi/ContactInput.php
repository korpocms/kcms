<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

/**
 * One contact to save: with the ID of a contact the member keeps, or null
 * for a new one. Empty optional values are none.
 */
final readonly class ContactInput
{
    public function __construct(
        public ?string $id,
        public string $name,
        public ?string $phone,
        public ?string $email,
        public ?string $comment,
    ) {}
}
