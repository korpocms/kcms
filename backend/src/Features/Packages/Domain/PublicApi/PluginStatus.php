<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The lifecycle state of an installed plugin (ADR 013).
 */
enum PluginStatus: string
{
    case Enabled = 'enabled';
    case Disabled = 'disabled';
    case Failed = 'failed';
}
