<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * An account a member can be linked to, with the member it is linked to,
 * if any.
 */
final readonly class AccountChoice
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $email,
        public ?string $memberId,
    ) {}
}
