<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

enum SaveFieldsUnavailable implements SaveMemberFieldsFailure
{
    /** The feature that keeps the fields could not save them. */
    case Failed;
}
