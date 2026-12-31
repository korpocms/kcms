<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * What decides whether a member is on a Verteiler of their profile.
 */
enum ProfileReason: string
{
    /** The rule for the member's status or position alone. */
    case Rule = 'rule';

    /** The member joined or left it. */
    case OwnChoice = 'own_choice';

    /** Whether someone added the member by hand. */
    case ByHand = 'by_hand';
}
