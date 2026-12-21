<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

// Allowed: an enum variant.
enum ItemMissing implements FindItemFailure
{
    case NotFound;
    case Archived;
}
