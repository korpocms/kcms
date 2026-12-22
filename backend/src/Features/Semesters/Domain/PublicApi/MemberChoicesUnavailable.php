<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum MemberChoicesUnavailable implements MemberChoicesFailure
{
    /** The feature that owns members could not read them. */
    case MembersUnavailable;
}
