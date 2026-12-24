<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SearchFilesFailure implements Failure
{
    /** A date of a range is no valid day. */
    case InvalidDate;

    /** The names of the people could not be read; the error is logged. */
    case NamesFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
