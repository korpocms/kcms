<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum SemestersUnavailable implements SemestersFailure
{
    /** The semesters could not be read. */
    case Failed;
}
