<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

enum SetKvNumberRefused implements SetKvNumberFailure
{
    /** The number is not one capital letter followed by one to four digits. */
    case Malformed;

    /** Another member has the number. */
    case Taken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
