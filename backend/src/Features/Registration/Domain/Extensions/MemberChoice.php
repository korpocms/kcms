<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * A member a request's account can be linked to.
 */
final readonly class MemberChoice
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
