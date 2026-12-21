<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

enum MembersUnavailable implements MembersFailure
{
    /** The feature that owns members could not read them. */
    case Failed;
}
