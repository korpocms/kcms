<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Model;

/**
 * A contact as the caller entered it, not yet checked: with the ID of a
 * contact the member keeps, or null for a new one.
 */
final readonly class ContactDraft
{
    public function __construct(
        public ?string $id,
        public string $name,
        public ?string $phone,
        public ?string $email,
        public ?string $comment,
    ) {}
}
