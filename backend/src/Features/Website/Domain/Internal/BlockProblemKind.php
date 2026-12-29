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
    case ValueOutOfRange;
}
