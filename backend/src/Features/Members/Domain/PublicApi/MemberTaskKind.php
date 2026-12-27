<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * Something the caller's own profile data lacks or should confirm.
 */
enum MemberTaskKind
{
    /** The member has no address. */
    case AddressMissing;

    /** The member has no photo. */
    case PhotoMissing;

    /** The member has neither a mobile nor a landline number. */
    case ContactMissing;

    /** An address was last confirmed or changed a year ago or longer. */
    case ConfirmAddress;

    /** The e-mail address was last confirmed or changed a year ago or longer. */
    case ConfirmEmail;
}
