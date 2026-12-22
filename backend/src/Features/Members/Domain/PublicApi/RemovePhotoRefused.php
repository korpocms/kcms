<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum RemovePhotoRefused implements RemovePhotoFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The database or the file storage could not be used; the error is logged. */
    case Unavailable;
}
