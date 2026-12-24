<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum AlbumContentFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The names of the uploaders could not be read. */
    case NamesUnavailable;
}
