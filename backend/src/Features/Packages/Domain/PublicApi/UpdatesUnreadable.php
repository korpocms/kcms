<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The state of the updates cannot be read; the error is logged.
 */
enum UpdatesUnreadable implements UpdatesFailure
{
    /** The configuration file of the update mode is unreadable or invalid. */
    case ModeUnreadable;

    /** The update sources or their configuration cannot be read. */
    case SourcesUnreadable;

    /** The stored updates cannot be read. */
    case UpdatesUnreadable;
}
