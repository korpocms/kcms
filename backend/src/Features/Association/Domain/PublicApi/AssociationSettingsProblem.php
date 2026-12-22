<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * Why a value of the general settings was refused.
 */
enum AssociationSettingsProblem
{
    /** The name is no single line of text. */
    case NameNotOneLine;

    /** The name has more than 100 characters. */
    case NameTooLong;

    /** The list has more than 10 addresses. */
    case TooManyAddresses;

    /** An address is no http(s) origin without a path. */
    case AddressInvalid;

    /** The main address uses http, although its host is not the local machine. */
    case MainAddressInsecure;

    /** An earlier address is the same. */
    case AddressDuplicate;

    /** The list leaves out the origin of the saving request, which would lock the caller out. */
    case RequestOriginMissing;
}
