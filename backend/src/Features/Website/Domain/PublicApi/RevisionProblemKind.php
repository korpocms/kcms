<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Internal\BlockProblemKind;

/**
 * What is wrong with the title, a block, or the value of a field.
 */
enum RevisionProblemKind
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
    case ImageUnknown;
    case AltMissing;
    case LinkIncomplete;
    case PageUnknown;
    case AddressInvalid;
    case TooFewEntries;
    case TooManyEntries;
    case ValueOutOfRange;

    public static function of(BlockProblemKind $kind): self
    {
        return match ($kind) {
            BlockProblemKind::IdMalformed => self::IdMalformed,
            BlockProblemKind::IdDuplicate => self::IdDuplicate,
            BlockProblemKind::TypeUnknown => self::TypeUnknown,
            BlockProblemKind::ChildrenNotAllowed => self::ChildrenNotAllowed,
            BlockProblemKind::FieldUnknown => self::FieldUnknown,
            BlockProblemKind::ValueMissing => self::ValueMissing,
            BlockProblemKind::ValueOfWrongType => self::ValueOfWrongType,
            BlockProblemKind::ValueTooLong => self::ValueTooLong,
            BlockProblemKind::ValueNotOneLine => self::ValueNotOneLine,
            BlockProblemKind::ImageUnknown => self::ImageUnknown,
            BlockProblemKind::AltMissing => self::AltMissing,
            BlockProblemKind::LinkIncomplete => self::LinkIncomplete,
            BlockProblemKind::PageUnknown => self::PageUnknown,
            BlockProblemKind::AddressInvalid => self::AddressInvalid,
            BlockProblemKind::TooFewEntries => self::TooFewEntries,
            BlockProblemKind::TooManyEntries => self::TooManyEntries,
            BlockProblemKind::ValueOutOfRange => self::ValueOutOfRange,
        };
    }
}
