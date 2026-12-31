<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * Whether updates start by themselves (PRD 003).
 */
enum UpdateMode: string
{
    /** The update run starts a found update by itself. */
    case Automatic = 'automatic';

    /** A found update waits for an administrator. */
    case Manual = 'manual';
}
