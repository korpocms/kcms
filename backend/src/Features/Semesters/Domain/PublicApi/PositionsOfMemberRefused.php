<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum PositionsOfMemberRefused implements PositionsOfMemberFailure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;
}
