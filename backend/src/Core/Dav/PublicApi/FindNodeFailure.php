<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a tree has no node to answer with.
 */
enum FindNodeFailure implements Failure
{
    /** Nothing has this path, or the principal may not know of it; the server answers 404. */
    case NotFound;

    /** The principal may not use the tree at all; the server answers 403. */
    case NotPermitted;

    /** The nodes could not be read; the server answers 500. */
    case ReadFailed;
}
