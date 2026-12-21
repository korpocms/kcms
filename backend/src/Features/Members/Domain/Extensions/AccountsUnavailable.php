<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

enum AccountsUnavailable implements AccountsFailure
{
    /** The feature that owns accounts could not read them. */
    case Failed;
}
