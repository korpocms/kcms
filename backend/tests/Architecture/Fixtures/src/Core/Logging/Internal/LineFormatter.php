<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\Internal;

use Kcms\Core\Clock\PublicApi\Clock;

// Allowed: core Internal → a module listed in "uses".
final readonly class LineFormatter
{
    public function __construct(public Clock $clock) {}
}
