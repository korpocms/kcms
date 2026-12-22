<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

enum SemestersUnavailable implements SemestersFailure
{
    /** The feature that owns semesters could not read them. */
    case Failed;
}
