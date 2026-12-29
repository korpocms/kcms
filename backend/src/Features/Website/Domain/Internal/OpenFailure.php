<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum OpenFailure implements Failure
{
    case NoAddress;
    case MailNotConfigured;
    case SettingsUnreadable;
}
