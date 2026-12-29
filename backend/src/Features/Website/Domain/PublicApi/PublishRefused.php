<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum PublishRefused implements PublishFailure
{
    /** The page does not exist or has no such revision. */
    case UnknownRevision;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
