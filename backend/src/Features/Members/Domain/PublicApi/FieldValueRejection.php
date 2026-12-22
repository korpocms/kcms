<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * Why a feature refused the value of one of its fields.
 */
enum FieldValueRejection
{
    /** The value does not have the form the field requires. */
    case Malformed;

    /** Another member has the value, which the field keeps unique. */
    case Taken;
}
