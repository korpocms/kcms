<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Model;

/**
 * One emergency contact of a member: whom to call if something happens
 * to the member. Only the name is required.
 */
final readonly class Contact
{
    public function __construct(
        public string $id,
        public string $name,
        public ?string $phone,
        public ?string $email,
        public ?string $comment,
    ) {}
}
