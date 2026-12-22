<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ReplaceFailure implements Failure
{
    /** More than the limit of contacts. */
    case TooManyContacts;

    /** A contact has no name. */
    case NameMissing;

    /** A value is longer than its column allows. */
    case TooLong;

    /** An e-mail address is not one. */
    case EmailMalformed;

    /** An ID is not one of the member's contacts, or is given twice. */
    case UnknownContact;

    /** The system could not provide random bytes for a new ID. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
