<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * What a rule of a Verteiler applies to, as stored.
 */
enum SubjectKind: string
{
    case Status = 'status';
    case Position = 'position';
}
