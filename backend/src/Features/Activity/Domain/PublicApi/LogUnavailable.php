<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

enum LogUnavailable implements LogFailure
{
    /** The log could not be read; the error is logged. */
    case LogUnreadable;
}
