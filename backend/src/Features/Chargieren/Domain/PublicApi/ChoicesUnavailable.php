<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum ChoicesUnavailable implements ChoicesFailure
{
    /** The feature that owns the organizations could not read them. */
    case HostsUnavailable;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;
}
