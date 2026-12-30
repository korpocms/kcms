<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseFailure implements Failure
{
    case Malformed;

    /** The body has a document type, which could define entities. */
    case DocumentType;
}
