<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

enum ChoicesUnavailable implements ChoicesFailure
{
    /** The feature that owns members could not read them. */
    case MembersUnavailable;
}
