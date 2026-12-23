<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * Whether a position is a Charge or an Amt (office).
 */
enum PositionKind
{
    case Charge;
    case Office;
}
