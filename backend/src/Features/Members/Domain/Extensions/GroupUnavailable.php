<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

enum GroupUnavailable implements GroupFailure
{
    /** The feature that keeps the fields could not read them. */
    case Failed;
}
