<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * A person of the association (PRD 005).
 */
final readonly class Member
{
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        /** The account linked to the member, if any. */
        public ?string $userRef = null,
    ) {}
}
