<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

enum KvNumberUnavailable implements KvNumberFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
