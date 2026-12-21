<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The package types this application installs. The index format also
 * knows plugins, which are deferred; their entries are skipped (ADR 015).
 */
enum PackageType: string
{
    case Core = 'core';
}
