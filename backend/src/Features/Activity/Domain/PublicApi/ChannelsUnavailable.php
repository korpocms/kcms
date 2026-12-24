<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

enum ChannelsUnavailable implements ChannelsFailure
{
    /** The channels could not be read; the error is logged. */
    case LogUnreadable;
}
