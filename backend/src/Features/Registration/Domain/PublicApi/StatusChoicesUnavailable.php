<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

enum StatusChoicesUnavailable implements StatusChoicesFailure
{
    /** The feature that owns members failed. */
    case MembersUnavailable;
}
