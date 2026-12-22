<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * The unit a series repeats in, named like the iCalendar FREQ in lower
 * case.
 */
enum Frequency: string
{
    case Daily = 'daily';
    case Weekly = 'weekly';
    case Monthly = 'monthly';
}
