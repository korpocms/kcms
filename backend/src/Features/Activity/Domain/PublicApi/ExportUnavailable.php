<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

enum ExportUnavailable implements ExportFailure
{
    /** The log could not be read; the error is logged. */
    case LogUnreadable;
}
