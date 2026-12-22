<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

enum CreateAccountRefused implements CreateAccountFailure
{
    /** The e-mail address or the display name is invalid. */
    case InvalidData;

    /** An account with this e-mail address exists already. */
    case EmailTaken;

    /** The feature that owns accounts failed. */
    case Failed;
}
