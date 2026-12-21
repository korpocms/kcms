<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The member linked to an account, with its status today, if any.
 */
final readonly class AccountMember
{
    public function __construct(
        public string $id,
        public string $name,
        public ?StatusView $status,
    ) {}
}
