<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * What is wrong with an entry of the navigation.
 */
enum NavigationEntryProblemKind
{
    /** The label is not one line of 1 to 100 characters. */
    case LabelInvalid;

    /** It leads to a page and an address, or to neither. */
    case TargetAmbiguous;

    /** The address is no https address of at most 2000 characters. */
    case UrlInvalid;
}
