<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

/**
 * How a single date of a series departs from it.
 */
enum DateMark
{
    /** The date is left out. */
    case Skipped;

    /** The date stays and is shown as cancelled. */
    case Cancelled;
}
