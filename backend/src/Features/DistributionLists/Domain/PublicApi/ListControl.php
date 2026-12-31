<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * Whether a member may change that they are on a Verteiler (PRD 014).
 */
enum ListControl: string
{
    /** "Abmeldbar" or "Anmeldbar": the member joins and leaves it. */
    case Switch = 'switch';

    /** "Immer" or "Von Hand": the member cannot change it. */
    case Fixed = 'fixed';
}
