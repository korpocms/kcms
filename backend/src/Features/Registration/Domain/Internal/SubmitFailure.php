<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SubmitFailure implements Failure
{
    /** The e-mail address, a name, or the birthday is invalid. */
    case InvalidData;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
