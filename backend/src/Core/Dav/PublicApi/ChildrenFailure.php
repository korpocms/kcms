<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a directory cannot be listed. It is never an empty listing instead,
 * because apps that sync would delete their copies.
 */
enum ChildrenFailure implements Failure
{
    /** The directory has gone since it was found; the server answers 404. */
    case NotFound;

    /** The nodes could not be read; the server answers 500. */
    case ReadFailed;
}
