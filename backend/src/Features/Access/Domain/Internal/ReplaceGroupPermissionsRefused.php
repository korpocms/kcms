<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

enum ReplaceGroupPermissionsRefused implements ReplaceGroupPermissionsFailure
{
    /** The reference does not have the form <feature>.<kind>:<id> (ADR 036). */
    case MalformedGroupReference;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
