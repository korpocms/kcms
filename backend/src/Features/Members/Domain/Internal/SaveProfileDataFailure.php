<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveProfileDataFailure implements Failure
{
    case UnknownMember;

    /** The e-mail address is malformed. */
    case InvalidEmail;

    /** The birth date is no real day, or lies in the future. */
    case InvalidBirthDate;

    /** More than four addresses. */
    case TooManyAddresses;

    /** An address lacks its label, street, postcode, or city, has no valid country code, or impossible coordinates. */
    case InvalidAddress;

    /** A value is longer than its column allows. */
    case TooLong;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
