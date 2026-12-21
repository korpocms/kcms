<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * Why a change of members or statuses was refused.
 */
enum MembersRejection
{
    case UnknownMember;
    case UnknownStatus;
    case StatusInUse;
    case AccountLinked;
    case UnknownStatusChange;
    case StatusChangeDateTaken;
}
