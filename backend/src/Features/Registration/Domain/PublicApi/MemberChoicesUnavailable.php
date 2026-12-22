<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

enum MemberChoicesUnavailable implements MemberChoicesFailure
{
    /** The feature that owns members failed. */
    case MembersUnavailable;
}
