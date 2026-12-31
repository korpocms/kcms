<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The rule of a Verteiler for a status or position (PRD 014): always on it, on it
 * unless the member left, only if the member joined, only if added by
 * hand, or never.
 */
enum ListRule: string
{
    case Always = 'always';
    case OptOut = 'opt_out';
    case OptIn = 'opt_in';
    case ByHand = 'by_hand';
    case Never = 'never';
}
