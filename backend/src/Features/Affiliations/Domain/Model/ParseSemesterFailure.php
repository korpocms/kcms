<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseSemesterFailure implements Failure
{
    /** The text is not a year of four digits followed by S or W. */
    case Malformed;

    /** The year lies outside of the years a step can have. */
    case OutOfRange;
}
