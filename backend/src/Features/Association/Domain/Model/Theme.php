<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Model;

/**
 * The colour theme of the installation. The value is the identifier the
 * installation configuration stores.
 */
enum Theme: string
{
    /** The theme while none is chosen. */
    case Violet = 'violet';

    case DarkRed = 'darkred';

    case Pink = 'pink';

    case LightGreen = 'lightgreen';

    case Green = 'green';

    case Blue = 'blue';

    case LightBlue = 'lightblue';

    case Graphite = 'graphite';
}
