<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Result\PublicApi\Failure;

enum DecodeSeoFailure implements Failure
{
    case NotJson;

    /** It is no object, or an attribute has another type. */
    case UnexpectedShape;
}
