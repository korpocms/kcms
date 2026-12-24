<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum ActivityRefused implements ActivityFailure
{
    /** The cursor is not one a page of the activity log returned. */
    case InvalidCursor;

    /** Another feature could not be asked; the error is logged. */
    case Unavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
