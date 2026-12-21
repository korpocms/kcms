<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * Why a change of members or statuses was refused.
 */
enum MembersProblem
{
    case UnknownMember;
    case UnknownStatus;
    case StatusInUse;
    case UnknownFieldGroup;
    case FieldsRejected;
    case UnknownAccount;
    case AccountLinked;
    case UnknownStatusChange;
    case StatusChangeDateTaken;
    case NoOwnMember;
}
