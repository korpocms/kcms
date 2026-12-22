<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

/**
 * One emergency contact of a member.
 */
final readonly class ContactView
{
    public function __construct(
        public string $id,
        public string $name,
        public ?string $phone,
        public ?string $email,
        public ?string $comment,
    ) {}
}
