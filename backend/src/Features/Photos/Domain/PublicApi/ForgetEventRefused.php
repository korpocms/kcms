<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

enum ForgetEventRefused implements ForgetEventFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
