<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * The feature refused the value of one of its fields.
 */
final readonly class FieldValueRejected implements SaveMemberFieldsFailure
{
    /**
     * @param MemberField $field the field whose value was refused, with the texts of its rejections
     */
    public function __construct(
        public MemberField $field,
        public MemberFieldRejection $reason,
    ) {}
}
