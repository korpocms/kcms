<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * The colour theme of the installation. The value names it in the API and
 * its style sheet Presentation/Theme/<value>.css.
 */
enum AssociationTheme: string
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
