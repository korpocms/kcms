<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Fixtures\MetaRules\Incomplete;

// Forbidden: a class in the rules directory that is no rule.
final readonly class NotARule
{
    public function matrixId(): string
    {
        return 'ARCH-01';
    }
}
