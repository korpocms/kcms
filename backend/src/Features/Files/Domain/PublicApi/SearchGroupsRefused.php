<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum SearchGroupsRefused implements SearchGroupsFailure
{
    /** The groups could not be read; the error is logged. */
    case Unavailable;
}
