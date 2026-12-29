<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseSlugFailure implements Failure
{
    /** It is empty or has characters other than lower-case letters, digits, and inner hyphens. */
    case Malformed;

    case TooLong;

    /** Its address belongs to another part of KCMS (ADR 021). */
    case Reserved;
}
