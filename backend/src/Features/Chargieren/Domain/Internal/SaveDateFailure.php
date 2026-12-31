<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveDateFailure implements Failure
{
    /** No Chargiertermin has this ID. */
    case UnknownDate;

    /** The name is blank. */
    case NameMissing;

    /** The host is not one of the organizations to choose from. */
    case UnknownHost;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
