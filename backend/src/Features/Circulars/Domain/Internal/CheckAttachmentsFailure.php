<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum CheckAttachmentsFailure implements Failure
{
    case TooMany;
    case TooLarge;

    /** A file is an executable or a script. */
    case Refused;
}
