<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The lifecycle state of an installed plugin (ADR 013).
 */
enum PluginState: string
{
    case Enabled = 'enabled';
    case Disabled = 'disabled';

    /** It was enabled, but loading or registering it failed. */
    case Failed = 'failed';
}
