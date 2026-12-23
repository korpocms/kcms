<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * What a detail of a result holds.
 */
enum ResultDetailType: string
{
    case Text = 'text';
    case Date = 'date';
    case Period = 'period';
    case Flag = 'flag';
}
