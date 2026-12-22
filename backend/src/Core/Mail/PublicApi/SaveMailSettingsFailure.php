<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the mail settings were not saved. The stored settings, if any, are
 * unchanged.
 */
enum SaveMailSettingsFailure implements Failure
{
    /** The stored password was to be kept, but the stored settings cannot be read. */
    case StoredSettingsUnreadable;

    /** The file could not be written; the log says why. */
    case NotWritten;
}
