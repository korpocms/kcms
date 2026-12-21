<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum SaveMemberFieldsRefused implements SaveMemberFieldsFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** No field group has this key. */
    case UnknownFieldGroup;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** A feature that keeps fields about members failed; it logged why. */
    case FieldsUnavailable;
}
