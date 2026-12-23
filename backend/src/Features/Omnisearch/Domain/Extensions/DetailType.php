<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * What a detail of a result holds.
 */
enum DetailType: string
{
    case Text = 'text';
    case Date = 'date';
    case Period = 'period';
    case Flag = 'flag';
}
