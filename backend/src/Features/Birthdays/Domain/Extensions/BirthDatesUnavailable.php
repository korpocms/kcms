<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\Extensions;

enum BirthDatesUnavailable implements BirthDatesFailure
{
    /** The feature that owns members could not read them. */
    case Failed;
}
