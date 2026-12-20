<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

use Kcms\Core\Logging\PublicApi\Logger;

// Forbidden: a package references application code (ARCH-16, ARCH-15).
final readonly class PluginContext
{
    public function __construct(public Logger $logger) {}
}
