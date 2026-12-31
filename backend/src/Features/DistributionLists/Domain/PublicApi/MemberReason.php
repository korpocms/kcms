<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * Why a member is on a Verteiler (PRD 014).
 */
enum MemberReason: string
{
    /** The rule of the member's status puts them on it. */
    case Status = 'status';

    /** The rule of a position the member holds today puts them on it. */
    case Position = 'position';

    /** The member joined it. */
    case OwnChoice = 'own_choice';

    /** Someone added the member by hand. */
    case ByHand = 'by_hand';
}
