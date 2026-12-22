<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

enum SaveMailSettingsRefused implements SaveMailSettingsFailure
{
    /** The stored password was to be kept, but the stored settings cannot be read. */
    case StoredSettingsUnreadable;

    /** The settings could not be written; the error is logged. */
    case StorageFailed;
}
