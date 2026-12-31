<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * Why a member is on a Verteiler, or is not.
 */
enum Reason
{
    /** The rule of the member's status decides alone. */
    case StatusRule;

    /** The rule of a position the member holds decides alone. */
    case PositionRule;

    /** The member joined or left the list. */
    case OwnChoice;

    /** Someone added the member by hand. */
    case ByHand;

    /** The member's status and positions have no rule but "Nie". */
    case NoRule;
}
