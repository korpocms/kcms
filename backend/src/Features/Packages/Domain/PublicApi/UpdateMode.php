<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * Whether updates start by themselves (PRD 003).
 */
enum UpdateMode
{
    case Automatic;

    /** A found update waits for an administrator. */
    case Manual;
}
