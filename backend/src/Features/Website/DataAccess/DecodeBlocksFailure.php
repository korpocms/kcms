<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Result\PublicApi\Failure;

enum DecodeBlocksFailure implements Failure
{
    case NotJson;

    /** A block lacks its ID or type, or a part has another type. */
    case UnexpectedShape;
}
