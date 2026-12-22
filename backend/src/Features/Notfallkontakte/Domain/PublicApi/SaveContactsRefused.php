<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

enum SaveContactsRefused implements SaveContactsFailure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** More than 20 contacts. */
    case TooManyContacts;

    /** A contact has no name. */
    case NameMissing;

    /**
     * A value is too long: a name over 200 characters, a phone number over
     * 50, an e-mail address over 254, or a comment over 500.
     */
    case TooLong;

    /** An e-mail address is not one. */
    case EmailMalformed;

    /** An ID is not one of the member's contacts, or is given twice. */
    case UnknownContact;

    /** The system could not provide random bytes for a new ID. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that owns members could not read them. */
    case MembersUnavailable;
}
