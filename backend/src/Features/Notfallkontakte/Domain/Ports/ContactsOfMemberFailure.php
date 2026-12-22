<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ContactsOfMemberFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
