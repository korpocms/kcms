<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

enum MailSettingsRefused implements MailSettingsFailure
{
    /** The stored mail settings cannot be read; the error is logged. */
    case SettingsUnreadable;
}
