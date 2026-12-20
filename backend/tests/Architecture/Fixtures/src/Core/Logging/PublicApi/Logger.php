<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Logging\Internal\LineFormatter;

// Allowed: core PublicApi → its own Internal.
final readonly class Logger
{
    public function __construct(public LineFormatter $formatter) {}
}
