<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The feature that keeps the field refused its value. The field carries
 * the details that explain each rejection.
 */
final readonly class FieldValueRefused implements SaveMemberFieldsFailure
{
    public function __construct(
        public FieldView $field,
        public FieldValueRejection $reason,
    ) {}
}
