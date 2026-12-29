<?php

declare(strict_types=1);

namespace Kcms\Core\Images\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum WriteJpegFailure implements Failure
{
    /** GD could not create the scaled image. */
    case ScalingFailed;

    /** The file could not be written; nothing is left of it. */
    case StorageFailed;
}
