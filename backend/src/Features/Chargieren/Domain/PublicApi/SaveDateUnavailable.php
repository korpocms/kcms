<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum SaveDateUnavailable implements SaveDateFailure
{
    /** The feature that owns the organizations could not read them. */
    case HostsUnavailable;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
