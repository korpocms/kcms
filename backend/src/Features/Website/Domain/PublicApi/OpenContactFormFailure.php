<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why pages leave out their contact form.
 */
enum OpenContactFormFailure implements Failure
{
    /** The website has no contact address. */
    case NoAddress;

    /** No mail server is configured. */
    case MailNotConfigured;

    /** The settings could not be read; the error is logged. */
    case SettingsUnreadable;
}
