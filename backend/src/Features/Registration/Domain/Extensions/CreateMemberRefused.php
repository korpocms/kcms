<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

enum CreateMemberRefused implements CreateMemberFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The account is linked to another member. */
    case AccountLinked;

    /** The feature that owns members failed. */
    case Failed;
}
