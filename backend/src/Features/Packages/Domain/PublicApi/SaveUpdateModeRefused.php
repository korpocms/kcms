<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The update mode was not changed. The old one stays.
 */
enum SaveUpdateModeRefused implements SaveUpdateModeFailure
{
    /** The mode could not be stored; the error is logged. */
    case StorageFailed;
}
