<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

enum MembershipsUnavailable implements MembershipsFailure
{
    /** The feature that owns members could not read them. */
    case Failed;
}
