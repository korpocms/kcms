<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum SetGroupPermissionsRefused implements SetGroupPermissionsFailure
{
    /** The reference does not have the form <feature>.<kind>:<id> (ADR 036). */
    case MalformedGroupReference;

    /** A feature keeps the group's permissions unchanged, such as those of an archived position. */
    case Locked;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
