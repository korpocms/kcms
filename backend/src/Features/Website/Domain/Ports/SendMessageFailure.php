<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum SendMessageFailure implements Failure
{
    /** The contact address is no e-mail address. */
    case RecipientInvalid;

    /** The mail could not be sent; the mail module has logged why. */
    case NotSent;
}
