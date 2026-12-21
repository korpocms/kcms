<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

final readonly class SessionUser
{
    public function __construct(
        public string $displayName,
        public string $email,
    ) {}
}
