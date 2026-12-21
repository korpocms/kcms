<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * Why a plugin operation was refused.
 */
enum PackagesProblem
{
    case UnknownPlugin;
    case PluginRejected;
}
