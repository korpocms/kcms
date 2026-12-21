<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * How a scheduler run ended.
 */
enum RunStatus
{
    /** No job was due; nothing ran. */
    case NotDue;

    /** Another runner holds the lock; nothing ran. */
    case Locked;

    /** The due jobs ran, each with its own outcome. */
    case Ran;

    /** The scheduler itself failed, for example without its tables. */
    case Failed;
}
