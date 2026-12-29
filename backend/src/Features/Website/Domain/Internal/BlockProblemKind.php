<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * What is wrong with a block or with the value of one of its fields.
 */
enum BlockProblemKind
{
    case IdMalformed;
    case IdDuplicate;
    case TypeUnknown;
    case ChildrenNotAllowed;
    case FieldUnknown;
    case ValueMissing;
    case ValueOfWrongType;
    case ValueTooLong;
    case ValueNotOneLine;

    /** No image has the ID, for example because it was deleted. */
    case ImageUnknown;

    /** An image is neither described nor marked as decorative. */
    case AltMissing;

    /** A link has a label without a target or a target without a label. */
    case LinkIncomplete;

    /** A link leads to a page that does not exist, for example because it was deleted. */
    case PageUnknown;

    /** A link leads to an address that LinkAddress refuses. */
    case AddressInvalid;

    case TooFewEntries;

    case TooManyEntries;

    case ValueOutOfRange;
}
