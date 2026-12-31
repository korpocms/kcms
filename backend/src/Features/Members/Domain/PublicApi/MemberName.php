<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member's ID and display name, for other features that show members.
 */
final readonly class MemberName
{
    public function __construct(
        public string $id,
        public string $name,
        /** Whether an account is linked to the member. */
        public bool $hasAccount = false,
        /** Whether they left or died by today. */
        public bool $isFormer = false,
    ) {}
}
