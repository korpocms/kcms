<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the mail settings could not be read from config/mail.php or, in
 * the development release, from the MAIL_* environment variables.
 */
enum ReadMailSettingsFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is not a PHP file that returns an array literal. */
    case FileMalformed;

    /** An entry is missing, has the wrong type, or the settings are invalid. */
    case FileInvalid;

    /** The MAIL_* environment variables of the development release hold invalid settings. */
    case EnvironmentInvalid;
}
