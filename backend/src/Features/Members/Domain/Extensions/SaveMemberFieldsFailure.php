<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The feature refused the value of one of its fields.
 */
final readonly class SaveMemberFieldsFailure implements Failure
{
    /**
     * @param MemberField $field the field whose value was refused, with the texts of its rejections
     */
    public function __construct(
        public MemberField $field,
        public MemberFieldRejection $reason,
    ) {}
}
