<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

enum PackageType: string
{
    case Core = 'core';
    case Plugin = 'plugin';
}
