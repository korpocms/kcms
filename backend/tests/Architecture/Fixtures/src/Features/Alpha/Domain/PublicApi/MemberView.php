<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\PublicApi;

// Allowed: the external model is final readonly.
final readonly class MemberView
{
    public function __construct(public string $name) {}
}
