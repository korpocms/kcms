<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\PublicApi;

// Forbidden: an external model that is final but mutable.
final class MemberDraft
{
    public function __construct(public string $name) {}
}
