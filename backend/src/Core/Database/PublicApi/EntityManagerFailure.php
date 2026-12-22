<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum EntityManagerFailure implements Failure
{
    /** The metadata cache cannot use the configured cache directory. */
    case CacheDirectoryUnusable;
}
