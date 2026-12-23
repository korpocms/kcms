<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * What search results sort by when a view sorts by a field instead of
 * relevance (PRD 011).
 */
enum NodeSortField
{
    /** Directories first, then by name. */
    case Name;

    /** The last change. */
    case Updated;

    /** The name of who changed it last. */
    case Changer;

    /** The name of who uploaded or created it. */
    case Creator;

    /** The size; directories have none and come last. */
    case Size;

    /** The upload or creation. */
    case Created;
}
